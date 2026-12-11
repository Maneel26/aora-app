import { Opportunity } from "@/lib/types";
import { JobProvider, JobSearchQuery } from "../types";
import { AtsCompany, companiesFor } from "../ats/registry";
import { assessUkEligibility } from "../ats/uk-eligibility";
import { atsHtmlToText, collectFromBoards, fetchBoardJson, queryIncludesUk, titleMatchesKeywords } from "../ats/shared";

/**
 * Greenhouse Job Board API — documented, public, no authentication for GET
 * (https://docs.greenhouse.io/job-board.html). `content=true` returns each job's full description
 * (entity-escaped HTML); `pay_transparency=true` adds `pay_input_ranges` when the employer publishes
 * one. Greenhouse has no structured work-arrangement field, so workArrangement is always null here —
 * never read out of a location label like "Remote (UK)".
 */

export interface GreenhouseJob {
  id: number;
  title?: string;
  absolute_url?: string;
  location?: { name?: string };
  content?: string;
  first_published?: string;
  /** Employer-set closing date — rarely supplied (2 of 1,543 jobs in the Stage 33 sample). */
  application_deadline?: string | null;
  pay_input_ranges?: { min_cents?: number; max_cents?: number; currency_type?: string }[];
}

interface GreenhouseBoardResponse {
  jobs?: GreenhouseJob[];
}

/** Maps one Greenhouse job into an Opportunity, or null when it isn't explicitly UK-eligible. */
export function adaptGreenhouseJob(job: GreenhouseJob, company: AtsCompany): Opportunity | null {
  // Only the posting's own stated location. `offices` is deliberately ignored: it's a board-level
  // association, not the posting's location — verified live, Fin's Dublin-only postings list both
  // their Dublin and London offices, so reading offices would wrongly make them UK roles.
  const uk = assessUkEligibility([job.location?.name]);
  if (!uk.eligible) return null;

  // Only a single, unambiguous published range — several ranges are usually per-location (often
  // US), and picking one would be a guess.
  const ranges = job.pay_input_ranges ?? [];
  const range = ranges.length === 1 ? ranges[0] : null;
  const hasRange = range != null && typeof range.min_cents === "number" && typeof range.max_cents === "number" && !!range.currency_type;

  const description = atsHtmlToText(job.content, { entityEscaped: true });
  const sourceJobId = `${company.identifier}:${job.id}`;

  return {
    id: `greenhouse:${sourceJobId}`,
    source: "greenhouse",
    sourceJobId,
    title: job.title?.trim() || "Untitled role",
    company: company.name,
    location: job.location?.name?.trim() || null,
    locationCountryCode: "gb",
    locationLocality: uk.locality,
    description,
    descriptionType: description ? "full" : null,
    salaryMin: hasRange ? Math.round(range.min_cents! / 100) : null,
    salaryMax: hasRange ? Math.round(range.max_cents! / 100) : null,
    currency: hasRange ? range.currency_type! : null,
    salaryIsEstimate: false,
    workArrangement: null,
    // `first_published` is the posting's original publication date. Greenhouse's `updated_at` is
    // deliberately not used: it's a board-wide bulk timestamp (67 of Monzo's 72 jobs share one),
    // not a re-post.
    createdAt: job.first_published ?? null,
    applicationDeadline: job.application_deadline ?? null,
    // Greenhouse's absolute_url is the job's own page with its application form — either on
    // Greenhouse (job-boards.greenhouse.io) or the employer's own careers site (e.g. stripe.com).
    originalUrl: job.absolute_url ?? null,
    applicationUrl: job.absolute_url ?? null,
    sponsorshipStatus: "not_stated",
  };
}

async function fetchJobs(company: AtsCompany): Promise<GreenhouseJob[]> {
  const url = `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(company.identifier)}/jobs?content=true&pay_transparency=true`;
  return ((await fetchBoardJson(url)) as GreenhouseBoardResponse).jobs ?? [];
}

/** Every job currently on the board (any title), with its deadline when the employer set one. */
export async function greenhouseListedJobs(company: AtsCompany): Promise<Map<string, { applicationDeadline: string | null }>> {
  return new Map((await fetchJobs(company)).map((j) => [String(j.id), { applicationDeadline: j.application_deadline ?? null }]));
}

/** Every UK-eligible posting on the board, adapted — used to look one up by id (the intelligence route analyses the server's own copy, never client text). */
export async function greenhouseBoardOpportunities(company: AtsCompany): Promise<Opportunity[]> {
  return (await fetchJobs(company)).map((job) => adaptGreenhouseJob(job, company)).filter((o): o is Opportunity => o !== null);
}

async function searchCompany(company: AtsCompany, query: JobSearchQuery): Promise<Opportunity[]> {
  return (await fetchJobs(company))
    .filter((job) => titleMatchesKeywords(job.title ?? "", query.keywords))
    .map((job) => adaptGreenhouseJob(job, company))
    .filter((o): o is Opportunity => o !== null);
}

export const greenhouseProvider: JobProvider = {
  name: "greenhouse",
  async search(query: JobSearchQuery): Promise<Opportunity[]> {
    if (!queryIncludesUk(query)) return [];
    return collectFromBoards("greenhouse", companiesFor("greenhouse"), (company) => searchCompany(company, query));
  },
};
