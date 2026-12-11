/** Where the text Aora actually analysed came from. "adzuna" is always the safe fallback for
    Adzuna listings; "provider" is the job source's own text used as-is (e.g. a full ATS description). */
export type JobSourceTextOrigin = "adzuna" | "structured_listing" | "provider";

/**
 * How much of the real listing this text represents. "unknown" exists for defensive completeness
 * (a source we can't vouch for either way) but V1 never actually produces it: enrichment is only
 * ever accepted once it passes the acceptance checks in acceptance.ts, at which point it's treated
 * as "full" (a publisher's own schema.org JobPosting description is meant to be the complete
 * listing) — anything that doesn't clear acceptance falls all the way back to the Adzuna snippet,
 * which is always "partial" (Adzuna's own docs confirm the 500-character cap).
 */
export type JobSourceCompleteness = "full" | "partial" | "unknown";

/**
 * The best source text Aora actually analysed for one opportunity — distinct from
 * `Opportunity.description`, which stays exactly what the provider (Adzuna) supplied. Keeping
 * these separate is the point: PROVIDER DATA (what Adzuna gave us) is never overwritten by
 * ANALYSIS SOURCE (what Aora fed the model), even when analysis used something richer.
 */
export interface JobSourceText {
  text: string;
  source: JobSourceTextOrigin;
  /** The URL this text was actually retrieved from — null for the Adzuna fallback when there's no `originalUrl` to point to. */
  sourceUrl: string | null;
  completeness: JobSourceCompleteness;
  retrievedAt: string;
}
