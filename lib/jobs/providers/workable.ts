import { Opportunity } from "@/lib/types";
import { JobProvider, JobSearchQuery } from "../types";
import { AtsCompany, companiesFor } from "../ats/registry";
import { assessUkEligibility } from "../ats/uk-eligibility";
import { atsHtmlToText, collectFromBoards, fetchBoardJson, queryIncludesUk, titleMatchesKeywords } from "../ats/shared";

/**
 * Workable public jobs route — the careers-page endpoint Workable's own help centre documents
 * (`workable.com/api/accounts/{subdomain}?details=true`, which redirects here). No authentication;
 * company-scoped, so a verified registry identifier is required. `details=true` returns each job's
 * full description (HTML). No salary field; no sponsorship field; `telecommuting: true` is the only
 * work-arrangement signal — `false` is not read as On-site.
 */

export interface WorkableLocation {
  country?: string;
  countryCode?: string;
  city?: string;
  region?: string;
  hidden?: boolean;
}

export interface WorkableJob {
  title?: string;
  shortcode: string;
  telecommuting?: boolean;
  url?: string;
  application_url?: string;
  published_on?: string;
  country?: string;
  city?: string;
  state?: string;
  locations?: WorkableLocation[];
  description?: string;
}

interface WorkableAccountResponse {
  name?: string;
  jobs?: WorkableJob[];
}

export function workableBoardUrl(company: AtsCompany): string {
  return `https://apply.workable.com/api/v1/widget/accounts/${encodeURIComponent(company.identifier)}?details=true`;
}

function locationLabel(l: WorkableLocation): string {
  return [l.city, l.region, l.country].filter(Boolean).join(", ");
}

/** Maps one Workable job into an Opportunity, or null when it isn't explicitly UK-eligible. */
export function adaptWorkableJob(job: WorkableJob, company: AtsCompany): Opportunity | null {
  const locations = (job.locations ?? []).filter((l) => !l.hidden);
  const labels = locations.length ? locations.map(locationLabel) : [[job.city, job.state, job.country].filter(Boolean).join(", ")];
  const countries = locations.length ? locations.map((l) => l.countryCode ?? l.country) : [job.country];
  const uk = assessUkEligibility(labels, countries);
  if (!uk.eligible) return null;

  const description = atsHtmlToText(job.description);
  const sourceJobId = `${company.identifier}:${job.shortcode}`;

  return {
    id: `workable:${sourceJobId}`,
    source: "workable",
    sourceJobId,
    title: job.title?.trim() || "Untitled role",
    company: company.name,
    location: labels.filter(Boolean).join(" / ") || null,
    locationCountryCode: "gb",
    locationLocality: uk.locality,
    description,
    descriptionType: description ? "full" : null,
    salaryMin: null,
    salaryMax: null,
    currency: null,
    salaryIsEstimate: false,
    workArrangement: job.telecommuting === true ? "Remote" : null,
    // `published_on` is the posting's publication date (day precision).
    createdAt: job.published_on ?? null,
    originalUrl: job.url ?? null,
    applicationUrl: job.application_url ?? null,
    sponsorshipStatus: "not_stated",
  };
}

async function fetchJobs(company: AtsCompany): Promise<WorkableJob[]> {
  return ((await fetchBoardJson(workableBoardUrl(company))) as WorkableAccountResponse).jobs ?? [];
}

/** Every job currently published on the account (any title) — feed presence = still published. */
export async function workableListedJobs(company: AtsCompany): Promise<Map<string, { applicationDeadline: string | null }>> {
  return new Map((await fetchJobs(company)).map((j) => [j.shortcode, { applicationDeadline: null }]));
}

/** Every UK-eligible posting on the board, adapted — used to look one up by id (the intelligence route analyses the server's own copy, never client text). */
export async function workableBoardOpportunities(company: AtsCompany): Promise<Opportunity[]> {
  return (await fetchJobs(company)).map((job) => adaptWorkableJob(job, company)).filter((o): o is Opportunity => o !== null);
}

async function searchCompany(company: AtsCompany, query: JobSearchQuery): Promise<Opportunity[]> {
  return (await fetchJobs(company))
    .filter((job) => titleMatchesKeywords(job.title ?? "", query.keywords))
    .map((job) => adaptWorkableJob(job, company))
    .filter((o): o is Opportunity => o !== null);
}

export const workableProvider: JobProvider = {
  name: "workable",
  async search(query: JobSearchQuery): Promise<Opportunity[]> {
    if (!queryIncludesUk(query)) return [];
    return collectFromBoards("workable", companiesFor("workable"), (company) => searchCompany(company, query));
  },
};
