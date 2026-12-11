import { Opportunity } from "@/lib/types";
import { JobProvider, JobSearchQuery } from "../types";

const CURRENCY_BY_COUNTRY: Record<string, string> = {
  gb: "GBP",
  de: "EUR",
  fr: "EUR",
  nl: "EUR",
  it: "EUR",
  at: "EUR",
  us: "USD",
  ca: "CAD",
  au: "AUD",
  in: "INR",
  br: "BRL",
  pl: "PLN",
  za: "ZAR",
  sg: "SGD",
  mx: "MXN",
};

interface AdzunaJob {
  id: string;
  title?: string;
  company?: { display_name?: string };
  // `area` is Adzuna's own geographic hierarchy, broadest to narrowest — e.g.
  // ["UK", "South West England", "Wiltshire", "Swindon"] or ["Deutschland", "Berlin"]. Confirmed
  // against real API responses: `display_name` alone is not reliable for this (it's often just
  // "City, County" with no country at all — e.g. "Swindon, Wiltshire" — which is the root cause of
  // the location-filtering bug this field fixes).
  location?: { display_name?: string; area?: string[] };
  description?: string;
  salary_min?: number;
  salary_max?: number;
  salary_is_predicted?: string | number;
  created?: string;
  redirect_url?: string;
}

interface AdzunaSearchResponse {
  results?: AdzunaJob[];
}

/** Maps one raw Adzuna job into Aora's normalized Opportunity — the only place that knows Adzuna's shape. */
function adaptAdzunaJob(raw: AdzunaJob, country: string): Opportunity {
  // The narrowest entry in Adzuna's own hierarchy, when there is one more specific than the
  // country itself (a length-1 area means Adzuna only knew the country, e.g. ["Deutschland"]).
  const area = raw.location?.area ?? [];
  const locality = area.length > 1 ? area[area.length - 1] : null;

  return {
    id: `adzuna:${raw.id}`,
    source: "adzuna",
    sourceJobId: String(raw.id),
    title: raw.title?.trim() || "Untitled role",
    company: raw.company?.display_name?.trim() || null,
    location: raw.location?.display_name?.trim() || null,
    // `country` is the code this request was scoped to, not text parsed from the response — see
    // the Opportunity.locationCountryCode doc comment for why that's the authoritative source.
    locationCountryCode: country,
    locationLocality: locality,
    description: raw.description?.trim() || null,
    // The official Adzuna search endpoint only ever returns a truncated snippet, never the full posting.
    descriptionType: raw.description ? "snippet" : null,
    salaryMin: typeof raw.salary_min === "number" ? Math.round(raw.salary_min) : null,
    salaryMax: typeof raw.salary_max === "number" ? Math.round(raw.salary_max) : null,
    currency: CURRENCY_BY_COUNTRY[country] ?? null,
    salaryIsEstimate: raw.salary_is_predicted === "1" || raw.salary_is_predicted === 1,
    // Adzuna has no structured remote/hybrid/onsite field — never guessed from location or description text.
    workArrangement: null,
    createdAt: raw.created ?? null,
    originalUrl: raw.redirect_url ?? null,
    // redirect_url goes through Adzuna (its own listing page or a job board), not to an employer or
    // ATS application page — audited against real listings, so it never counts as one.
    applicationUrl: null,
    // Adzuna has no sponsorship field at all, structured or otherwise.
    sponsorshipStatus: "not_stated",
  };
}

async function searchOneKeyword(keyword: string, country: string, resultsPerPage: number, salaryMin?: number): Promise<Opportunity[]> {
  const appId = process.env.ADZUNA_APP_ID;
  const appKey = process.env.ADZUNA_APP_KEY;

  if (!appId || !appKey) {
    throw new Error("Adzuna credentials are not configured (ADZUNA_APP_ID / ADZUNA_APP_KEY).");
  }

  const url = new URL(`https://api.adzuna.com/v1/api/jobs/${country}/search/1`);
  url.searchParams.set("app_id", appId);
  url.searchParams.set("app_key", appKey);
  url.searchParams.set("what", keyword);
  url.searchParams.set("results_per_page", String(resultsPerPage));
  url.searchParams.set("content-type", "application/json");
  // Best-effort — Adzuna's documented `salary_min` param, not independently re-verified against
  // their live docs in this codebase. Sent only when the caller has an actual constraint (Strict
  // minimum ON); discover-opportunities.ts also re-applies the same floor after normalization, so
  // correctness never depends on Adzuna actually honouring this.
  if (typeof salaryMin === "number") url.searchParams.set("salary_min", String(salaryMin));

  // Revalidate every 15 minutes rather than on every request — job listings don't
  // need to be second-fresh, and this keeps us well inside Adzuna's free-tier quota.
  const response = await fetch(url.toString(), { next: { revalidate: 900 } });

  if (!response.ok) {
    throw new Error(`Adzuna request failed with status ${response.status}`);
  }

  const data: AdzunaSearchResponse = await response.json();
  return (data.results ?? []).map((raw) => adaptAdzunaJob(raw, country));
}

export const adzunaProvider: JobProvider = {
  name: "adzuna",
  async search({ keywords, countries, resultsPerPage = 20, salaryMin }: JobSearchQuery): Promise<Opportunity[]> {
    // Adzuna scopes search by a single country per request (it's part of the URL path, not a
    // filter), so a multi-country brief needs one request per (country, keyword) pair — run
    // separately and merged, same reasoning as the existing per-keyword split: safer than guessing
    // at undocumented multi-value syntax, and it dedupes cleanly by job id regardless of overlap.
    const combos = countries.flatMap((country) => keywords.map((keyword) => ({ keyword, country })));
    const resultsByCombo = await Promise.all(
      combos.map(({ keyword, country }) => searchOneKeyword(keyword, country, resultsPerPage, salaryMin))
    );

    const seen = new Set<string>();
    const merged: Opportunity[] = [];
    for (const opportunity of resultsByCombo.flat()) {
      if (seen.has(opportunity.id)) continue;
      seen.add(opportunity.id);
      merged.push(opportunity);
    }
    return merged;
  },
};
