import { NextResponse } from "next/server";
import { initialProjects } from "@/lib/experience-data";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { loadCachedJson } from "@/lib/dev-cache";
import { buildCandidateEvidenceIndex } from "@/lib/evidence-retrieval/index-builder";

const PROJECT_IDS = ["ledger-plus", "glb-product-shots", "quiet", "montech"];

export async function GET() {
  const experienceAnalyses: ExperienceAnalysis[] = [];
  for (const projectId of PROJECT_IDS) {
    const analysis = await loadCachedJson<ExperienceAnalysis>(`${projectId}.experience`);
    if (!analysis) {
      return NextResponse.json({ error: `Cached ExperienceAnalysis not found for ${projectId}.` }, { status: 404 });
    }
    experienceAnalyses.push(analysis);
  }

  const index = buildCandidateEvidenceIndex(initialProjects, experienceAnalyses);
  return NextResponse.json({ count: index.length, index });
}
