import { OpportunityIntelligencePayload } from "./types";

/**
 * Process-memory only — NOT a persistence layer. This deliberately does not write to disk:
 * Aora has no committed deployment target yet, and the project's default (Vercel-style
 * serverless) gives no guarantee that local filesystem writes survive between invocations or
 * across instances. `.dev-analysis-cache/` is gitignored dev-only tooling for exactly that
 * reason and must not become a production dependency (see PROJECT_STATUS.md).
 *
 * What this DOES give production, safely: within one warm server process (e.g. `next start`
 * running continuously, or a warm serverless instance serving back-to-back requests), repeat
 * drawer-opens for the same opportunity skip the Analyzer+Matcher calls. On a cold start, a
 * restart, or a second instance, it's simply empty — a cache miss just recomputes, never returns
 * stale or wrong data.
 *
 * Real persistence (so a cold start doesn't mean "pay for the OpenAI calls again") is a follow-up
 * that needs actual infrastructure Aora doesn't have yet — a database or a managed KV/blob store.
 * Not attempted here per instruction not to assume filesystem persistence is safe.
 */
const memoryCache = new Map<string, OpportunityIntelligencePayload>();

/**
 * Keyed by opportunityId + analyzer version + a fingerprint of the exact source text analysed —
 * never opportunityId alone. Without the source-text fingerprint, an opportunity analysed once
 * from the 500-character Adzuna snippet would keep serving that stale analysis for the rest of
 * the warm process even after job-source enrichment (lib/enrichment/) later supplies richer text
 * for that same opportunity. A different fingerprint is simply a cache miss, never a stale hit.
 */
export function buildIntelligenceCacheKey(opportunityId: string, analyzerVersion: string, sourceFingerprint: string): string {
  return `${opportunityId}:${analyzerVersion}:${sourceFingerprint}`;
}

export function getCachedIntelligence(key: string): OpportunityIntelligencePayload | undefined {
  return memoryCache.get(key);
}

export function setCachedIntelligence(key: string, payload: OpportunityIntelligencePayload): void {
  memoryCache.set(key, payload);
}
