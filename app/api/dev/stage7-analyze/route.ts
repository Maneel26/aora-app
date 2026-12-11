import { NextResponse } from "next/server";
import { searchOpportunities } from "@/lib/jobs/job-service";
import { runOpenAiAnalysis, toOpportunityAnalysis } from "@/lib/analysis/providers/openai-analyzer";
import { saveCachedJson } from "@/lib/dev-cache";

/**
 * Stage 7 generalisation test — three opportunities picked deliberately outside the
 * Matcher V2 tuning set (Ocho). Frozen OpportunityAnalyzer V3, unmodified.
 */
const TARGETS = [
  { id: "adzuna:5848187594", company: "SumUp", cacheKey: "sumup" },
  { id: "adzuna:5699153711", company: "Bask Health", cacheKey: "bask-health" },
  { id: "adzuna:5727329393", company: "Adria Solutions", cacheKey: "adria-solutions-ux" },
];

export async function GET() {
  const { opportunities, failedProviders } = await searchOpportunities({
    keywords: ["Product Designer", "Senior Product Designer"],
    countries: ["gb"],
  });

  const results = [];

  for (const target of TARGETS) {
    const opportunity = opportunities.find((o) => o.id === target.id);
    if (!opportunity) {
      results.push({ cacheKey: target.cacheKey, error: `${target.company} listing (${target.id}) not found in current Adzuna results — it may have rotated out.` });
      continue;
    }

    try {
      const { result, usage, latencyMs } = await runOpenAiAnalysis(opportunity);
      const analysis = toOpportunityAnalysis(opportunity, result);
      await saveCachedJson(`${target.cacheKey}.opportunity`, analysis);
      results.push({ cacheKey: target.cacheKey, opportunity, analysis, usage, latencyMs, costUsd: null });
    } catch (error) {
      results.push({ cacheKey: target.cacheKey, error: error instanceof Error ? error.message : "Unknown error" });
    }
  }

  return NextResponse.json({ failedProviders, results });
}
