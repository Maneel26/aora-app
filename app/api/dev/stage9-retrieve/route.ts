import { NextResponse } from "next/server";
import { initialProjects } from "@/lib/experience-data";
import { OpportunityAnalysis, ExtractedRequirement } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { loadCachedJson } from "@/lib/dev-cache";
import { buildCandidateEvidenceIndex } from "@/lib/evidence-retrieval/index-builder";
import { retrieveLexical } from "@/lib/evidence-retrieval/lexical";
import { retrieveSemantic } from "@/lib/evidence-retrieval/semantic";
import { retrieveHybrid } from "@/lib/evidence-retrieval/hybrid";
import { preserveEvidenceOutcomePairs } from "@/lib/evidence-retrieval/outcome-pairing";
import { RetrievalResult } from "@/lib/evidence-retrieval/types";

const PROJECT_IDS = ["ledger-plus", "glb-product-shots", "quiet", "montech"];
const TOP_K = 8;

// The three known-failure fixtures from Stage 7/8 — evaluation targets, not hardcoded retrieval rules.
const FIXTURES = [
  { cacheKey: "ocho", requirementId: "requirement-1", label: "Ocho — end-to-end product experience / ownership" },
  { cacheKey: "sumup", requirementId: "requirement-0", label: "SumUp — contribute to defining product problems" },
  { cacheKey: "adria-solutions-ux", requirementId: "requirement-1", label: "Adria — frame problems / test ideas / validated solutions" },
];

export async function GET() {
  const experienceAnalyses: ExperienceAnalysis[] = [];
  for (const projectId of PROJECT_IDS) {
    const analysis = await loadCachedJson<ExperienceAnalysis>(`${projectId}.experience`);
    if (!analysis) return NextResponse.json({ error: `Missing ExperienceAnalysis for ${projectId}` }, { status: 404 });
    experienceAnalyses.push(analysis);
  }

  const index = buildCandidateEvidenceIndex(initialProjects, experienceAnalyses);

  const results = [];

  for (const fixture of FIXTURES) {
    const opportunityAnalysis = await loadCachedJson<OpportunityAnalysis>(`${fixture.cacheKey}.opportunity`);
    if (!opportunityAnalysis) {
      results.push({ fixture: fixture.label, error: "Missing OpportunityAnalysis" });
      continue;
    }
    const requirement: ExtractedRequirement | undefined = opportunityAnalysis.requirements.find(
      (r) => r.id === fixture.requirementId
    );
    if (!requirement) {
      results.push({ fixture: fixture.label, error: `Requirement ${fixture.requirementId} not found` });
      continue;
    }

    const lexical = retrieveLexical(requirement, index, TOP_K);
    const semantic = await retrieveSemantic(requirement, index, TOP_K);
    const hybrid = await retrieveHybrid(requirement, index, TOP_K);

    const withPairs = (result: RetrievalResult) => ({
      ...result,
      candidates: preserveEvidenceOutcomePairs(result.candidates, index, experienceAnalyses),
    });

    results.push({
      fixture: fixture.label,
      requirement: { id: requirement.id, summary: requirement.summary, sourceExcerpts: requirement.sourceExcerpts },
      lexical: withPairs(lexical),
      semantic: withPairs(semantic),
      hybrid: withPairs(hybrid),
    });
  }

  return NextResponse.json({ indexSize: index.length, results });
}
