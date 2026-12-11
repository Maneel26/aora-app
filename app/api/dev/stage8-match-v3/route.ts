import { NextResponse } from "next/server";
import { OpportunityAnalysis } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { runMatch, toEvidenceMatchSet } from "@/lib/evidence-matching/experimental/v3/providers/openai-matcher";
import { loadCachedJson, saveCachedJson } from "@/lib/dev-cache";

/**
 * Stage 8 — Matcher V3 regression + generalisation run. Reuses the exact cached
 * OpportunityAnalysis / ExperienceAnalysis objects from Stage 6C/7 — nothing regenerated.
 * Points at the preserved research-only V3 implementation (lib/evidence-matching/experimental/v3/)
 * since Stage 10A Step 0 reverted the live lib/evidence-matching/ module back to Matcher V2.
 */
const PROJECT_IDS = ["ledger-plus", "glb-product-shots", "quiet", "montech"];
const CACHE_KEYS = ["ocho", "sumup", "bask-health", "adria-solutions-ux"];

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
      results.push({ cacheKey, error: "No cached OpportunityAnalysis found." });
      continue;
    }

    try {
      const { result, usage, latencyMs } = await runMatch(opportunityAnalysis, experienceAnalyses);
      const matchSet = toEvidenceMatchSet(opportunityAnalysis, experienceAnalyses, result);
      await saveCachedJson(`${cacheKey}.match.v3`, matchSet);
      results.push({ cacheKey, opportunityAnalysis, matchSet, usage, latencyMs });
    } catch (error) {
      results.push({ cacheKey, error: error instanceof Error ? error.message : "Unknown error" });
    }
  }

  return NextResponse.json({ experienceProjectIds: PROJECT_IDS, results });
}
