import { Opportunity, WorkArrangement } from "@/lib/types";
import { JobProvider, JobSearchQuery } from "../types";
import { AtsCompany, companiesFor } from "../ats/registry";
import { assessUkEligibility } from "../ats/uk-eligibility";
import { atsHtmlToText, collectFromBoards, fetchBoardJson, queryIncludesUk, titleMatchesKeywords } from "../ats/shared";

/**
 * Lever Postings API — documented, public, no authentication for GET
 * (https://github.com/lever/postings-api), on api.lever.co or — for EU-hosted accounts —
 * api.eu.lever.co (see leverBoardUrl). A posting's full text is split across `description`,
 * `lists` (e.g. "What We Require") and `additional`; all three are kept, in order.
 */

export interface LeverPosting {
  id: string;
  text?: string;
  categories?: { location?: string; allLocations?: string[] };
  country?: string;
  workplaceType?: string;
  salaryRange?: { min?: number; max?: number; currency?: string; interval?: string };
  description?: string;
  lists?: { text?: string; content?: string }[];
  additional?: string;
  hostedUrl?: string;
  applyUrl?: string;
}

const WORKPLACE: Record<string, WorkArrangement> = { remote: "Remote", hybrid: "Hybrid", onsite: "Onsite" };

function fullPostingHtml(p: LeverPosting): string {
  const lists = (p.lists ?? []).map((l) => `<h3>${l.text ?? ""}</h3><ul>${l.content ?? ""}</ul>`).join("");
  return `${p.description ?? ""}${lists}${p.additional ?? ""}`;
}

/** Maps one Lever posting into an Opportunity, or null when it isn't explicitly UK-eligible. */
export function adaptLeverPosting(p: LeverPosting, company: AtsCompany): Opportunity | null {
  const labels = p.categories?.allLocations?.length ? p.categories.allLocations : [p.categories?.location];
  const uk = assessUkEligibility(labels, [p.country]);
  if (!uk.eligible) return null;

  const salary = p.salaryRange;
  const hasSalary = salary?.interval === "per-year-salary" && typeof salary.min === "number" && typeof salary.max === "number" && !!salary.currency;

  const description = atsHtmlToText(fullPostingHtml(p));
  const sourceJobId = `${company.identifier}:${p.id}`;

  return {
    id: `lever:${sourceJobId}`,
    source: "lever",
    sourceJobId,
    title: p.text?.trim() || "Untitled role",
    company: company.name,
    location: labels.filter(Boolean).join(" / ") || null,
    locationCountryCode: "gb",
    locationLocality: uk.locality,
    description,
    descriptionType: description ? "full" : null,
    salaryMin: hasSalary ? salary!.min! : null,
    salaryMax: hasSalary ? salary!.max! : null,
    currency: hasSalary ? salary!.currency! : null,
    salaryIsEstimate: false,
    workArrangement: (p.workplaceType && WORKPLACE[p.workplaceType]) || null,
    // Lever exposes only `createdAt` — when the posting record was created, not when it was
    // (re)published. Long-lived postings keep their original date (a live Palantir Product
    // Designer posting is dated 2013), so it isn't a reliable published date and is left null:
    // freshness then reads it as "open" (present in the feed, date not stated), never as old or new.
    createdAt: null,
    originalUrl: p.hostedUrl ?? null,
    applicationUrl: p.applyUrl ?? null,
    sponsorshipStatus: "not_stated",
  };
}

/** Lever runs two documented hosts; an EU-hosted account only answers on api.eu.lever.co. */
export function leverBoardUrl(company: AtsCompany): string {
  const host = company.region === "eu" ? "api.eu.lever.co" : "api.lever.co";
  return `https://${host}/v0/postings/${encodeURIComponent(company.identifier)}?mode=json`;
}

async function fetchPostings(company: AtsCompany): Promise<LeverPosting[]> {
  const data = await fetchBoardJson(leverBoardUrl(company));
  return Array.isArray(data) ? (data as LeverPosting[]) : [];
}

/** Every posting currently published on the board (any title) — feed presence is Lever's only "still published" signal. */
export async function leverListedJobs(company: AtsCompany): Promise<Map<string, { applicationDeadline: string | null }>> {
  return new Map((await fetchPostings(company)).map((p) => [p.id, { applicationDeadline: null }]));
}

/** Every UK-eligible posting on the board, adapted — used to look one up by id (the intelligence route analyses the server's own copy, never client text). */
export async function leverBoardOpportunities(company: AtsCompany): Promise<Opportunity[]> {
  return (await fetchPostings(company)).map((p) => adaptLeverPosting(p, company)).filter((o): o is Opportunity => o !== null);
}

async function searchCompany(company: AtsCompany, query: JobSearchQuery): Promise<Opportunity[]> {
  const postings = await fetchPostings(company);
  return postings
    .filter((p) => titleMatchesKeywords(p.text ?? "", query.keywords))
    .map((p) => adaptLeverPosting(p, company))
    .filter((o): o is Opportunity => o !== null);
}

export const leverProvider: JobProvider = {
  name: "lever",
  async search(query: JobSearchQuery): Promise<Opportunity[]> {
    if (!queryIncludesUk(query)) return [];
    return collectFromBoards("lever", companiesFor("lever"), (company) => searchCompany(company, query));
  },
};
