/**
 * The only destinations Aora will fetch a job page from and trust for JSON-LD extraction — found
 * by following real Adzuna redirect_url chains for a live sample (Stage 20 investigation): 8/10
 * landed on totaljobs.com or nijobs.com, both publishing standard schema.org/JobPosting JSON-LD.
 * Deliberately not "generic scraping" — every other destination (an employer's own site, an ATS,
 * an ad-network redirector like click.appcast.io) falls straight back to the Adzuna snippet.
 * Do not add a domain here without the same kind of verification these two had.
 */
const ALLOWLISTED_DOMAINS = ["totaljobs.com", "nijobs.com"];

/** True for the allowlisted domains themselves and any of their subdomains (e.g. `www.totaljobs.com`). */
export function isAllowlistedDestination(url: string): boolean {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase();
  } catch {
    return false;
  }
  return ALLOWLISTED_DOMAINS.some((domain) => host === domain || host.endsWith(`.${domain}`));
}
