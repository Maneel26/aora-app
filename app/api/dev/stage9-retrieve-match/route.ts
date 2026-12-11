import { NextResponse } from "next/server";
import { initialProjects } from "@/lib/experience-data";
import { OpportunityAnalysis } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { MatchDraft, MatchValidation } from "@/lib/evidence-matching/experimental/v3/types";
import { loadCachedJson, saveCachedJson } from "@/lib/dev-cache";
import { buildCandidateEvidenceIndex } from "@/lib/evidence-retrieval/index-builder";
import { retrieveHybrid } from "@/lib/evidence-retrieval/hybrid";
import { preserveEvidenceOutcomePairs } from "@/lib/evidence-retrieval/outcome-pairing";
import { candidatesToCapabilityIds, filterExperienceAnalysesToCapabilities } from "@/lib/evidence-retrieval/retriever-matcher-bridge";
import { runMatch, toEvidenceMatchSet } from "@/lib/evidence-matching/experimental/v3/providers/openai-matcher";

/**
 * Stage 9 experiment: Requirement -> hybrid retriever shortlist -> matcher.
 *
 * CORRECTION (found during Stage 10A Step 0): at the time this route originally ran, the live
 * lib/evidence-matching/ module had already been overwritten to Matcher V3 by Stage 8 and was
 * never reverted — so despite this file's original comment and the Stage 9 report's "frozen
 * Matcher V2" framing, the matcher actually exercised here was V3 (its output even carries
 * V3's selectionSummary field, visible in the original results). The Stage 9 findings about
 * calibration drift under a restricted candidate pool were therefore observed on V3, not V2 —
 * left uncorrected in the historical report per the instruction not to redo Stage 9, but the
 * import below is now pointed explicitly at the preserved research-only V3 implementation
 * (lib/evidence-matching/experimental/v3/) so this route keeps running exactly as it always did,
 * with its actual matcher version now honestly named rather than accidentally inherited.
 */
const PROJECT_IDS = ["ledger-plus", "glb-product-shots", "quiet", "montech"];
const CACHE_KEYS = ["ocho", "sumup", "adria-solutions-ux"];
const TOP_K = 8;

export async function GET() {
  const experienceAnalyses: ExperienceAnalysis[] = [];
  for (const projectId of PROJECT_IDS) {
    const analysis = await loadCachedJson<ExperienceAnalysis>(`${projectId}.experience`);
    if (!analysis) return NextResponse.json({ error: `Missing ExperienceAnalysis for ${projectId}` }, { status: 404 });
    experienceAnalyses.push(analysis);
  }

  const index = buildCandidateEvidenceIndex(initialProjects, experienceAnalyses);

  const jobResults = [];

  for (const cacheKey of CACHE_KEYS) {
    const opportunityAnalysis = await loadCachedJson<OpportunityAnalysis>(`${cacheKey}.opportunity`);
    if (!opportunityAnalysis) {
      jobResults.push({ cacheKey, error: "Missing OpportunityAnalysis" });
      continue;
    }

    const perRequirement = [];
    let totalUsage = { inputTokens: 0, outputTokens: 0 };
    let totalLatencyMs = 0;
    const combinedMatches: MatchDraft[] = [];
    const combinedValidation: MatchValidation = {
      invalidRequirementIds: [],
      invalidCapabilityIds: [],
      invalidSupportingEvidence: [],
      unsupportedSupportingEvidence: [],
      noneRelationshipViolations: [],
      invalidSelectionSummaryProjectIds: [],
    };

    for (const requirement of opportunityAnalysis.requirements) {
      const retrieval = await retrieveHybrid(requirement, index, TOP_K);
      const candidatesWithPairs = preserveEvidenceOutcomePairs(retrieval.candidates, index, experienceAnalyses);
      const capabilityIds = candidatesToCapabilityIds(candidatesWithPairs, experienceAnalyses);
      const filteredExperienceAnalyses = filterExperienceAnalysesToCapabilities(experienceAnalyses, capabilityIds);

      const syntheticOpportunityAnalysis: OpportunityAnalysis = { ...opportunityAnalysis, requirements: [requirement] };

      try {
        const { result, usage, latencyMs } = await runMatch(syntheticOpportunityAnalysis, filteredExperienceAnalyses);
        const matchSet = toEvidenceMatchSet(syntheticOpportunityAnalysis, filteredExperienceAnalyses, result);

        totalUsage = { inputTokens: totalUsage.inputTokens + (usage.inputTokens ?? 0), outputTokens: totalUsage.outputTokens + (usage.outputTokens ?? 0) };
        totalLatencyMs += latencyMs;
        combinedMatches.push(...matchSet.matches);
        combinedValidation.invalidRequirementIds.push(...matchSet.validation.invalidRequirementIds);
        combinedValidation.invalidCapabilityIds.push(...matchSet.validation.invalidCapabilityIds);
        combinedValidation.invalidSupportingEvidence.push(...matchSet.validation.invalidSupportingEvidence);
        combinedValidation.unsupportedSupportingEvidence.push(...matchSet.validation.unsupportedSupportingEvidence);
        combinedValidation.noneRelationshipViolations.push(...matchSet.validation.noneRelationshipViolations);
        combinedValidation.invalidSelectionSummaryProjectIds.push(...matchSet.validation.invalidSelectionSummaryProjectIds);

        perRequirement.push({
          requirementId: requirement.id,
          retrievedCapabilityIds: [...capabilityIds],
          shortlistProjectIds: filteredExperienceAnalyses.map((ea) => ea.projectId),
          match: matchSet.matches[0],
        });
      } catch (error) {
        perRequirement.push({ requirementId: requirement.id, error: error instanceof Error ? error.message : "Unknown error" });
      }
    }

    const combinedMatchSet = {
      matches: combinedMatches,
      opportunityId: opportunityAnalysis.opportunityId,
      experienceProjectIds: PROJECT_IDS,
      analyzedAt: new Date().toISOString(),
      modelUsed: "gpt-5.6-luna",
      // Corrected label — see file header. The original Stage 9 run (and its cache file below)
      // used this same string as "v2-via-hybrid-retrieval"; not rewritten, per instruction.
      matcherPromptVersion: "v3-via-hybrid-retrieval",
      validation: combinedValidation,
    };

    // Cache filename intentionally left as the original Stage 9 name (*.match.retriever-v2.json)
    // so a rerun updates the same artifact rather than forking a second one under a new name.
    await saveCachedJson(`${cacheKey}.match.retriever-v2`, combinedMatchSet);

    jobResults.push({ cacheKey, perRequirement, combinedMatchSet, usage: totalUsage, latencyMs: totalLatencyMs });
  }

  return NextResponse.json({ results: jobResults });
}
