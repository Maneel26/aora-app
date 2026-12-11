import { Opportunity } from "@/lib/types";
import { OpportunityAnalysis, OpportunityAnalyzer } from "./types";
import { openAiAnalyzer } from "./providers/openai-analyzer";

/** Swap this to change provider — nothing else in Aora needs to know which analyzer is active. */
const activeAnalyzer: OpportunityAnalyzer = openAiAnalyzer;

// In-memory only for this stage — no database yet. Keyed so a prompt or model change
// correctly invalidates old entries instead of silently reusing stale analysis.
const cache = new Map<string, OpportunityAnalysis>();

function cacheKey(opportunity: Opportunity): string {
  return `${opportunity.id}:${activeAnalyzer.modelUsed}:${activeAnalyzer.promptVersion}`;
}

export async function analyzeOpportunity(opportunity: Opportunity): Promise<OpportunityAnalysis> {
  const key = cacheKey(opportunity);
  const cached = cache.get(key);
  if (cached) return cached;

  const analysis = await activeAnalyzer.analyze(opportunity);
  cache.set(key, analysis);
  return analysis;
}
