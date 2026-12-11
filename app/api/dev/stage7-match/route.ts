import { NextResponse } from "next/server";
import { OpportunityAnalysis } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { runMatch, toEvidenceMatchSet } from "@/lib/evidence-matching/providers/openai-matcher";
import { loadCachedJson, saveCachedJson } from "@/lib/dev-cache";

const PROJECT_IDS = ["ledger-plus", "glb-product-shots", "quiet", "montech"];
const CACHE_KEYS = ["sumup", "bask-health", "adria-solutions-ux"];

export async function GET() {
  const experienceAnalyses: ExperienceAnalysis[] = [];
  for (const projectId of PROJECT_IDS) {
    const analysis = await loadCachedJson<ExperienceAnalysis>(`${projectId}.experience`);
    if (!analysis) {
      return NextResponse.json({ error: `Cached ExperienceAnalysis not found for ${projectId}.` }, { status: 404 });
    }
    experienceAnalyses.push(analysis);
  }

  const results = [];

  for (const cacheKey of CACHE_KEYS) {
    const opportunityAnalysis = await loadCachedJson<OpportunityAnalysis>(`${cacheKey}.opportunity`);
    if (!opportunityAnalysis) {
      results.push({ cacheKey, error: "No cached OpportunityAnalysis — run stage7-analyze first." });
      continue;
    }

    const classification = opportunityAnalysis.roleClassification.value;
    if (classification === "not_relevant" || classification === "uncertain") {
      results.push({ cacheKey, skipped: true, classification, reason: "Role classification not relevant/certain enough to match — branch stopped per Stage 7 instructions." });
      continue;
    }

    try {
      const { result, usage, latencyMs } = await runMatch(opportunityAnalysis, experienceAnalyses);
      const matchSet = toEvidenceMatchSet(opportunityAnalysis, experienceAnalyses, result);
      await saveCachedJson(`${cacheKey}.match`, matchSet);
      results.push({ cacheKey, opportunityAnalysis, matchSet, usage, latencyMs });
    } catch (error) {
      results.push({ cacheKey, error: error instanceof Error ? error.message : "Unknown error" });
    }
  }

  return NextResponse.json({ experienceProjectIds: PROJECT_IDS, results });
}
