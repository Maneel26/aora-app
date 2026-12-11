import { Opportunity, WorkArrangement } from "@/lib/types";
import { JobProvider, JobSearchQuery } from "../types";
import { AtsCompany, companiesFor } from "../ats/registry";
import { assessUkEligibility } from "../ats/uk-eligibility";
import { atsHtmlToText, collectFromBoards, fetchBoardJson, queryIncludesUk, titleMatchesKeywords } from "../ats/shared";

/**
 * Ashby public Job Postings API — documented, public, no authentication
 * (https://developers.ashbyhq.com/docs/public-job-posting-api). Returns full descriptions,
 * structured addresses, `workplaceType`, and — with `includeCompensation=true`, only when the
 * employer chose to publish it — compensation tiers.
 */

interface AshbyAddress {
  postalAddress?: { addressCountry?: string; addressLocality?: string };
}

interface AshbyCompensationComponent {
  compensationType?: string;
  interval?: string;
  currencyCode?: string | null;
  minValue?: number | null;
  maxValue?: number | null;
}

export interface AshbyJob {
  id: string;
  title?: string;
  location?: string;
  secondaryLocations?: { location?: string; address?: AshbyAddress }[];
  address?: AshbyAddress;
  workplaceType?: string | null;
  isListed?: boolean;
  publishedAt?: string;
  jobUrl?: string;
  applyUrl?: string;
  descriptionHtml?: string;
  descriptionPlain?: string;
  shouldDisplayCompensationOnJobPostings?: boolean;
  compensation?: { compensationTiers?: { components?: AshbyCompensationComponent[] }[] };
}

interface AshbyBoardResponse {
  jobs?: AshbyJob[];
}

const WORKPLACE: Record<string, WorkArrangement> = { Remote: "Remote", Hybrid: "Hybrid", OnSite: "Onsite" };

/** Only one published tier with exactly one annual base-salary component counts — anything else would mean choosing between figures. */
function explicitAnnualSalary(job: AshbyJob): { min: number; max: number; currency: string } | null {
  if (!job.shouldDisplayCompensationOnJobPostings) return null;
  const tiers = job.compensation?.compensationTiers ?? [];
  if (tiers.length !== 1) return null;
  const salaries = (tiers[0].components ?? []).filter((c) => c.compensationType === "Salary");
  if (salaries.length !== 1) return null;
  const s = salaries[0];
  if (s.interval !== "1 YEAR" || !s.currencyCode || typeof s.minValue !== "number" || typeof s.maxValue !== "number") return null;
  return { min: s.minValue, max: s.maxValue, currency: s.currencyCode };
}

/** Maps one Ashby job into an Opportunity, or null when it isn't explicitly UK-eligible. */
export function adaptAshbyJob(job: AshbyJob, company: AtsCompany): Opportunity | null {
  const secondary = job.secondaryLocations ?? [];
  const labels = [job.location, ...secondary.map((s) => s.location)];
  const countries = [job.address?.postalAddress?.addressCountry, ...secondary.map((s) => s.address?.postalAddress?.addressCountry)];
  const uk = assessUkEligibility(labels, countries);
  if (!uk.eligible) return null;

  const salary = explicitAnnualSalary(job);
  const description = atsHtmlToText(job.descriptionHtml) ?? (job.descriptionPlain?.trim() || null);
  const sourceJobId = `${company.identifier}:${job.id}`;

  return {
    id: `ashby:${sourceJobId}`,
    source: "ashby",
    sourceJobId,
    title: job.title?.trim() || "Untitled role",
    company: company.name,
    location: labels.filter(Boolean).join(" / ") || null,
    locationCountryCode: "gb",
    locationLocality: uk.locality,
    description,
    descriptionType: description ? "full" : null,
    salaryMin: salary?.min ?? null,
    salaryMax: salary?.max ?? null,
    currency: salary?.currency ?? null,
    salaryIsEstimate: false,
    workArrangement: (job.workplaceType && WORKPLACE[job.workplaceType]) || null,
    createdAt: job.publishedAt ?? null,
    originalUrl: job.jobUrl ?? null,
    applicationUrl: job.applyUrl ?? null,
    sponsorshipStatus: "not_stated",
  };
}

async function fetchBoard(company: AtsCompany): Promise<AshbyBoardResponse> {
  const url = `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(company.identifier)}?includeCompensation=true`;
  return (await fetchBoardJson(url)) as AshbyBoardResponse;
}

/**
 * Every posting currently on the board (any title). Feed presence is Ashby's authoritative "still
 * open" signal: its hosted job pages answer 200 even for ids that don't exist (verified Stage 33).
 */
export async function ashbyListedJobs(company: AtsCompany): Promise<Map<string, { applicationDeadline: string | null }>> {
  return new Map(((await fetchBoard(company)).jobs ?? []).filter((j) => j.isListed !== false).map((j) => [j.id, { applicationDeadline: null }]));
}

/** Every UK-eligible posting on the board, adapted — used to look one up by id (the intelligence route analyses the server's own copy, never client text). */
export async function ashbyBoardOpportunities(company: AtsCompany): Promise<Opportunity[]> {
  return ((await fetchBoard(company)).jobs ?? [])
    .filter((job) => job.isListed !== false)
    .map((job) => adaptAshbyJob(job, company))
    .filter((o): o is Opportunity => o !== null);
}

async function searchCompany(company: AtsCompany, query: JobSearchQuery): Promise<Opportunity[]> {
  const data = await fetchBoard(company);
  return (data.jobs ?? [])
    .filter((job) => job.isListed !== false && titleMatchesKeywords(job.title ?? "", query.keywords))
    .map((job) => adaptAshbyJob(job, company))
    .filter((o): o is Opportunity => o !== null);
}

export const ashbyProvider: JobProvider = {
  name: "ashby",
  async search(query: JobSearchQuery): Promise<Opportunity[]> {
    if (!queryIncludesUk(query)) return [];
    return collectFromBoards("ashby", companiesFor("ashby"), (company) => searchCompany(company, query));
  },
};
