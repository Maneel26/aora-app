import { EvidenceProject } from "@/lib/experience-types";
import { AnalysisResult, SupportingReference } from "./types";

export interface ValidationOutcome {
  invalidSupportingReferences: SupportingReference[];
  unsupportedCapabilityLabels: string[];
}

/**
 * Checks every capability's supporting references against the project's real evidence/outcome
 * ids. Nothing is dropped or repaired here — this only detects and exposes bad provenance.
 */
export function validateAnalysisResult(result: AnalysisResult, project: EvidenceProject): ValidationOutcome {
  const evidenceIds = new Set(project.evidence.map((e) => e.id));
  const outcomeIds = new Set(project.outcomes.map((o) => o.id));

  const invalidSupportingReferences: SupportingReference[] = [];
  const unsupportedCapabilityLabels: string[] = [];

  for (const capability of result.capabilities) {
    let validCount = 0;

    for (const ref of capability.supportingEvidence) {
      const validIds = ref.type === "evidence" ? evidenceIds : ref.type === "outcome" ? outcomeIds : null;
      if (validIds?.has(ref.id)) {
        validCount += 1;
      } else {
        invalidSupportingReferences.push(ref);
      }
    }

    if (validCount === 0) {
      unsupportedCapabilityLabels.push(capability.label);
    }
  }

  return { invalidSupportingReferences, unsupportedCapabilityLabels };
}
