// RESEARCH-ONLY — Stage 8's Matcher V3. See types.ts in this folder for context.
import { OpportunityAnalysis } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { AnalysisResult, MatchValidation } from "./types";

/**
 * Checks every match against the real requirement ids, capability ids, and evidence/outcome ids
 * it claims to reference. Nothing is dropped or repaired — this only detects and exposes.
 */
export function validateMatches(
  result: AnalysisResult,
  opportunityAnalysis: OpportunityAnalysis,
  experienceAnalyses: ExperienceAnalysis[]
): MatchValidation {
  const requirementIds = new Set(opportunityAnalysis.requirements.map((r) => r.id));
  const capabilityIds = new Set(experienceAnalyses.flatMap((ea) => ea.capabilities.map((c) => c.id)));
  const capabilitiesById = new Map(experienceAnalyses.flatMap((ea) => ea.capabilities.map((c) => [c.id, c] as const)));

  const projectIds = new Set(experienceAnalyses.map((ea) => ea.projectId));

  const invalidRequirementIds: string[] = [];
  const invalidCapabilityIds: string[] = [];
  const invalidSupportingEvidence: MatchValidation["invalidSupportingEvidence"] = [];
  const unsupportedSupportingEvidence: MatchValidation["unsupportedSupportingEvidence"] = [];
  const noneRelationshipViolations: string[] = [];
  const invalidSelectionSummaryProjectIds: MatchValidation["invalidSelectionSummaryProjectIds"] = [];

  for (const match of result.matches) {
    if (!requirementIds.has(match.requirementId)) {
      invalidRequirementIds.push(match.requirementId);
    }

    const citedCapabilities = match.capabilityIds
      .filter((id) => {
        if (capabilityIds.has(id)) return true;
        invalidCapabilityIds.push(id);
        return false;
      })
      .map((id) => capabilitiesById.get(id)!);

    // Build the set of evidence/outcome refs the cited capabilities actually support.
    const allowedRefs = new Set(citedCapabilities.flatMap((c) => c.supportingEvidence.map((ref) => `${ref.type}:${ref.id}`)));

    for (const ref of match.supportingEvidence) {
      const key = `${ref.type}:${ref.id}`;
      const belongsToSomeExperienceAnalysis = experienceAnalyses.some(
        (ea) => ea.projectId === ref.projectId && ea.capabilities.some((c) => c.supportingEvidence.some((s) => s.type === ref.type && s.id === ref.id))
      );
      if (!belongsToSomeExperienceAnalysis) {
        invalidSupportingEvidence.push(ref);
      } else if (!allowedRefs.has(key)) {
        // Resolves to something real, but not to anything the cited capabilities actually list.
        unsupportedSupportingEvidence.push(ref);
      }
    }

    const selectedCoverage = match.selectionSummary?.selectedCoverage ?? [];

    if (
      match.relationship === "none" &&
      (match.capabilityIds.length > 0 || match.supportingEvidence.length > 0 || selectedCoverage.length > 0)
    ) {
      noneRelationshipViolations.push(match.requirementId);
    }

    for (const coverage of selectedCoverage) {
      for (const projectId of coverage.projectIds) {
        if (!projectIds.has(projectId)) {
          invalidSelectionSummaryProjectIds.push({ requirementId: match.requirementId, projectId });
        }
      }
    }
  }

  return {
    invalidRequirementIds,
    invalidCapabilityIds,
    invalidSupportingEvidence,
    unsupportedSupportingEvidence,
    noneRelationshipViolations,
    invalidSelectionSummaryProjectIds,
  };
}
