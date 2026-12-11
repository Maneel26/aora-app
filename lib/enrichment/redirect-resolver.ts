import { fetchHtml } from "./http";
import { decodeHtmlEntities } from "./html-entities";

/**
 * Adzuna's redirect_url (Opportunity.originalUrl) does NOT issue an HTTP redirect (30x) — a plain
 * fetch gets back an HTML "land" page (200 OK) that navigates the browser itself, via a
 * `<meta http-equiv="refresh">` tag and a `window.location.replace(...)` call, both pointing at
 * the same real destination. Verified live against real Adzuna listings: neither of these needs
 * JS execution to read — this is a deterministic text parse of HTML Adzuna already returns to a
 * plain server-side fetch (confirmed with a standard browser User-Agent; no bot-detection block,
 * no cookie/session requirement observed). Per the enrichment brief, this is why no headless
 * browser or Playwright/Puppeteer dependency was needed: the "smallest reliable mechanism" here is
 * just reading the page Adzuna already serves.
 */
export function extractRedirectDestination(html: string): string | null {
  const metaRefresh = html.match(/<meta[^>]*http-equiv=["']?refresh["']?[^>]*content=["']\s*\d+\s*;\s*url=([^"'\s>]+)["']?/i);
  if (metaRefresh) return decodeHtmlEntities(metaRefresh[1]);

  const jsReplace = html.match(/window\.location\.replace\(\s*["']([^"']+)["']\s*\)/);
  if (jsReplace) return decodeHtmlEntities(jsReplace[1]);

  return null;
}

/** Fetches Adzuna's land page and extracts the single real destination it points to. Null on any failure. */
export async function resolveRedirectDestination(redirectUrl: string): Promise<string | null> {
  const html = await fetchHtml(redirectUrl);
  if (!html) return null;
  return extractRedirectDestination(html);
}
