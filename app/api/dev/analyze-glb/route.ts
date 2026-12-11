import { NextResponse } from "next/server";
import { initialProjects } from "@/lib/experience-data";
import { runExperienceAnalysis, toExperienceAnalysis, estimateCostUsd } from "@/lib/experience-analysis/providers/openai-analyzer";

export async function GET() {
  const project = initialProjects.find((p) => p.id === "glb-product-shots");
  if (!project) {
    return NextResponse.json({ error: "GLB Product Shots not found" }, { status: 404 });
  }

  try {
    const { result, usage, latencyMs } = await runExperienceAnalysis(project);
    const analysis = toExperienceAnalysis(project, result);
    return NextResponse.json({ analysis, usage, latencyMs, costUsd: estimateCostUsd(usage) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}
