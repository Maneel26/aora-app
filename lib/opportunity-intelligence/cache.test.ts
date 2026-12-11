import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIntelligenceCacheKey, getCachedIntelligence, setCachedIntelligence } from "./cache";
import { OpportunityIntelligencePayload } from "./types";

const PAYLOAD_A: OpportunityIntelligencePayload = {
  status: "unavailable",
  reason: "uncertain",
  analysisCoverage: "partial",
  sponsorship: { status: "not_stated", evidence: null },
};

const PAYLOAD_B: OpportunityIntelligencePayload = {
  status: "available",
  analysisCoverage: "full",
  requirements: [],
  roleContext: [],
  sponsorship: { status: "not_stated", evidence: null },
};

test("a cache hit returns exactly what was stored under the same key", () => {
  const key = buildIntelligenceCacheKey("adzuna:1", "model-x:v3", "fingerprint-a");
  setCachedIntelligence(key, PAYLOAD_A);
  assert.deepEqual(getCachedIntelligence(key), PAYLOAD_A);
});

test("a different source fingerprint for the same opportunity is a cache miss, not a stale hit", () => {
  const opportunityId = "adzuna:2";
  const staleKey = buildIntelligenceCacheKey(opportunityId, "model-x:v3", "adzuna-snippet-fingerprint");
  setCachedIntelligence(staleKey, PAYLOAD_A);

  // Simulates enrichment succeeding later within the same process: same opportunity, richer text,
  // different fingerprint — this must NOT return the analysis generated from the stale snippet.
  const enrichedKey = buildIntelligenceCacheKey(opportunityId, "model-x:v3", "enriched-listing-fingerprint");
  assert.equal(getCachedIntelligence(enrichedKey), undefined);

  setCachedIntelligence(enrichedKey, PAYLOAD_B);
  assert.deepEqual(getCachedIntelligence(enrichedKey), PAYLOAD_B);
  assert.deepEqual(getCachedIntelligence(staleKey), PAYLOAD_A);
});

test("a different analyzer version for the same opportunity+text is also a cache miss", () => {
  const key1 = buildIntelligenceCacheKey("adzuna:3", "model-x:v3", "same-fingerprint");
  const key2 = buildIntelligenceCacheKey("adzuna:3", "model-y:v4", "same-fingerprint");
  assert.notEqual(key1, key2);
});
