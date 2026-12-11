import { NextRequest, NextResponse } from "next/server";
import { initialProjects } from "@/lib/experience-data";
import { runExperienceAnalysis, toExperienceAnalysis, estimateCostUsd } from "@/lib/experience-analysis/providers/openai-analyzer";
import { loadCachedJson, saveCachedJson } from "@/lib/dev-cache";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";

export async function GET(request: NextRequest) {
  const projectId = request.nextUrl.searchParams.get("projectId");
  if (!projectId) {
    return NextResponse.json({ error: "projectId query param required" }, { status: 400 });
  }

  const cacheKey = `${projectId}.experience`;
  const cached = await loadCachedJson<ExperienceAnalysis>(cacheKey);
  if (cached) {
    return NextResponse.json({ analysis: cached, reused: true, usage: null, latencyMs: null, costUsd: null });
  }

  const project = initialProjects.find((p) => p.id === projectId);
  if (!project) {
    return NextResponse.json({ error: `Project not found: ${projectId}` }, { status: 404 });
  }

  try {
    const { result, usage, latencyMs } = await runExperienceAnalysis(project);
    const analysis = toExperienceAnalysis(project, result);
    await saveCachedJson(cacheKey, analysis);
    return NextResponse.json({ analysis, reused: false, usage, latencyMs, costUsd: estimateCostUsd(usage) });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "Unknown error" }, { status: 500 });
  }
}
