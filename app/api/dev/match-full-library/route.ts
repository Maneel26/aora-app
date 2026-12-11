import { NextResponse } from "next/server";
import { OpportunityAnalysis } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { runMatch, toEvidenceMatchSet, estimateCostUsd } from "@/lib/evidence-matching/providers/openai-matcher";
import { loadCachedJson } from "@/lib/dev-cache";

const PROJECT_IDS = ["glb-product-shots", "ledger-plus", "quiet", "montech"];

export async function GET() {
  const opportunityAnalysis = await loadCachedJson<OpportunityAnalysis>("ocho.opportunity");
  if (!opportunityAnalysis) {
    return NextResponse.json({ error: "Cached Ocho OpportunityAnalysis not found — seed it first." }, { status: 404 });
  }

  const experienceAnalyses: ExperienceAnalysis[] = [];
  for (const projectId of PROJECT_IDS) {
    const analysis = await loadCachedJson<ExperienceAnalysis>(`${projectId}.experience`);
    if (!analysis) {
      return NextResponse.json({ error: `Cached ExperienceAnalysis not found for ${projectId} — analyze it first.` }, { status: 404 });
    }
    experienceAnalyses.push(analysis);
  }

  try {
    const { result, usage, latencyMs } = await runMatch(opportunityAnalysis, experienceAnalyses);
    const matchSet = toEvidenceMatchSet(opportunityAnalysis, experienceAnalyses, result);
    return NextResponse.json({
      opportunityAnalysis,
      experienceAnalyses,
      matchSet,
      usage,
      latencyMs,
      costUsd: estimateCostUsd(usage),
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}
