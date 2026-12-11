import { Opportunity } from "@/lib/types";

export interface JobSearchQuery {
  /** Role titles to search for. A provider may need to issue one request per keyword. */
  keywords: string[];
  /** Provider-understood country codes, e.g. ["gb", "de"] — a provider may need one request per
      country per keyword, since most job-board APIs scope search by a single country at a time. */
  countries: string[];
  /** Only applied when the caller has an actual constraint to enforce (Search Brief's Strict
      minimum) — omitted entirely otherwise, so a provider never receives a fabricated filter. */
  salaryMin?: number;
  resultsPerPage?: number;
}

/**
 * What every job source must implement. The rest of Aora only ever talks to this
 * interface — never to a provider's own request/response shapes.
 */
export interface JobProvider {
  readonly name: string;
  search(query: JobSearchQuery): Promise<Opportunity[]>;
}
