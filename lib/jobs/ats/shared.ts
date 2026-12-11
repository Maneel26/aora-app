import { JobSearchQuery } from "../types";
import { htmlDescriptionToText } from "@/lib/enrichment/html-to-text";
import { decodeHtmlEntities } from "@/lib/enrichment/html-entities";
import { AtsCompany } from "./registry";

/**
 * Helpers shared by the three ATS adapters (greenhouse.ts / ashby.ts / lever.ts). Each adapter
 * still owns its own provider's response shape — nothing here knows any ATS's JSON.
 */

const BOARD_TTL_MS = 15 * 60 * 1000;
const BOARD_TIMEOUT_MS = 20_000;

// In-memory, per-process — same deliberate choice as lib/enrichment/cache.ts and
// lib/opportunity-intelligence/cache.ts (no durable store exists yet). Not Next's fetch cache:
// several real boards (Stripe ~5MB, Palantir ~6MB) exceed its 2MB per-entry limit.
const boardCache = new Map<string, { expiresAt: number; data: unknown }>();

/** Fetches one company's public board JSON, cached for 15 minutes. Throws on HTTP/network failure. */
export async function fetchBoardJson(url: string): Promise<unknown> {
  const cached = boardCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(BOARD_TIMEOUT_MS), headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data: unknown = await response.json();
  boardCache.set(url, { expiresAt: Date.now() + BOARD_TTL_MS, data });
  return data;
}

// Role-title matching lives in lib/jobs/title-match.ts (also used by the feed's ordering); the
// existing title guard (lib/discovery/title-guard.ts) still runs afterwards on the merged feed.
export { titleMatchesKeywords } from "../title-match";

/** ATS providers only watch UK companies (UK V1) — a brief that doesn't ask for the UK gets nothing from them. */
export function queryIncludesUk(query: JobSearchQuery): boolean {
  return query.countries.includes("gb");
}

/** HTML (possibly entity-escaped, as Greenhouse returns it) → plain text via the same deterministic, non-AI converter enrichment uses. */
export function atsHtmlToText(html: string | null | undefined, { entityEscaped = false } = {}): string | null {
  if (!html) return null;
  const markup = entityEscaped ? decodeHtmlEntities(html) : html;
  const text = htmlDescriptionToText(markup);
  return text.length > 0 ? text : null;
}

/**
 * Runs one adapter's per-company fetch across its registry entries. One company's board failing
 * (renamed identifier, outage) never hides the rest; the provider only fails as a whole — and so
 * shows up in job-service's `failedProviders` — when every board failed.
 */
export async function collectFromBoards<T>(providerName: string, companies: AtsCompany[], fetchCompany: (company: AtsCompany) => Promise<T[]>): Promise<T[]> {
  const settled = await Promise.allSettled(companies.map(fetchCompany));
  const results: T[] = [];
  let failures = 0;
  settled.forEach((outcome, i) => {
    if (outcome.status === "fulfilled") {
      results.push(...outcome.value);
    } else {
      failures += 1;
      const message = outcome.reason instanceof Error ? outcome.reason.message : String(outcome.reason);
      console.error(`[jobs] ${providerName} board "${companies[i].identifier}" failed:`, message);
    }
  });
  if (companies.length > 0 && failures === companies.length) {
    throw new Error(`All ${companies.length} ${providerName} boards failed.`);
  }
  return results;
}
