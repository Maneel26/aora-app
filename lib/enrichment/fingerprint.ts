import { createHash } from "node:crypto";

/**
 * A short deterministic fingerprint of the exact text a source represents. Used so a downstream
 * cache (the intelligence cache in lib/opportunity-intelligence/cache.ts) can key on "this exact
 * text was analysed," not just "this opportunity id was analysed" — the latter would keep serving
 * analysis of the 500-character Adzuna snippet even after enrichment later supplies richer text
 * for the same opportunity within the same warm process.
 */
export function fingerprintSourceText(text: string): string {
  return createHash("sha256").update(text).digest("hex").slice(0, 16);
}
