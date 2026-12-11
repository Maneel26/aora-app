import { JobSourceText } from "./types";

// Short-lived — long enough that rapidly reopening the same drawer within one session doesn't
// re-hammer a failing destination, short enough that a transient failure (a timeout, a momentary
// 5xx) doesn't harden into a permanent block for the rest of the warm process. Successful
// enrichment has no TTL: it's stable good news, same reasoning as opportunity-intelligence/cache.ts.
const NEGATIVE_TTL_MS = 10 * 60 * 1000;

interface CacheEntry {
  sourceText: JobSourceText;
  outcome: "success" | "failure";
  cachedAt: number;
}

// Process-memory only, same reasoning as opportunity-intelligence/cache.ts — no database yet, no
// filesystem-persistence guarantee on the project's stated deploy target.
const cache = new Map<string, CacheEntry>();

export function getCachedEnrichment(opportunityId: string): JobSourceText | null {
  const entry = cache.get(opportunityId);
  if (!entry) return null;

  if (entry.outcome === "failure" && Date.now() - entry.cachedAt > NEGATIVE_TTL_MS) {
    cache.delete(opportunityId);
    return null;
  }

  return entry.sourceText;
}

export function setCachedEnrichment(opportunityId: string, sourceText: JobSourceText, outcome: "success" | "failure"): void {
  cache.set(opportunityId, { sourceText, outcome, cachedAt: Date.now() });
}
