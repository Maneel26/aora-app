import { NextResponse } from "next/server";
import { searchOpportunities } from "@/lib/jobs/job-service";
import { runOpenAiAnalysis as runOpportunityAnalysis, toOpportunityAnalysis } from "@/lib/analysis/providers/openai-analyzer";
import { initialProjects } from "@/lib/experience-data";
import { runExperienceAnalysis, toExperienceAnalysis } from "@/lib/experience-analysis/providers/openai-analyzer";
import { runMatch, toEvidenceMatchSet, estimateCostUsd } from "@/lib/evidence-matching/providers/openai-matcher";

export async function GET() {
  const { opportunities } = await searchOpportunities({
    keywords: ["Product Designer", "Senior Product Designer"],
    countries: ["gb"],
  });

  const ocho = opportunities.find((o) => o.company === "Ocho" && o.title.toLowerCase().includes("senior product designer"));
  if (!ocho) {
    return NextResponse.json({ error: "Ocho listing not found in current results" }, { status: 404 });
  }

  const glb = initialProjects.find((p) => p.id === "glb-product-shots");
  if (!glb) {
    return NextResponse.json({ error: "GLB Product Shots not found" }, { status: 404 });
  }

  try {
    // Regenerate both frozen analyses fresh — nothing is persisted yet, so this is the only way to
    // get concrete objects. Both analyzers run exactly as frozen (V3 / experience-v1), unchanged.
    const oppRaw = await runOpportunityAnalysis(ocho);
    const opportunityAnalysis = toOpportunityAnalysis(ocho, oppRaw.result);

    const expRaw = await runExperienceAnalysis(glb);
    const experienceAnalysis = toExperienceAnalysis(glb, expRaw.result);

    const { result, usage, latencyMs } = await runMatch(opportunityAnalysis, [experienceAnalysis]);
    const matchSet = toEvidenceMatchSet(opportunityAnalysis, [experienceAnalysis], result);

    return NextResponse.json({
      opportunityAnalysis,
      experienceAnalysis,
      matchSet,
      matchUsage: usage,
      matchLatencyMs: latencyMs,
      matchCostUsd: estimateCostUsd(usage),
    });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}
