import { OpportunityAnalysis } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";

export type MatchRelationship = "direct" | "related" | "limited" | "none";

export interface MatchSupportingEvidence {
  projectId: string;
  type: "evidence" | "outcome";
  id: string;
}

/** The shape the model itself produces for one requirement's match — no validation fields yet. */
export interface MatchDraft {
  requirementId: string;
  relationship: MatchRelationship;
  capabilityIds: string[];
  /** Must be a subset of the evidence/outcome ids actually listed on the cited capabilities — checked, not trusted. */
  supportingEvidence: MatchSupportingEvidence[];
  /** Must describe the evidence relationship, never candidate proficiency/seniority. */
  explanation: string;
}

export interface AnalysisResult {
  matches: MatchDraft[];
}

export interface MatchValidation {
  /** requirementId values that don't exist in the supplied OpportunityAnalysis. */
  invalidRequirementIds: string[];
  /** capabilityId values that don't exist in any of the supplied ExperienceAnalysis objects. */
  invalidCapabilityIds: string[];
  /** supportingEvidence refs that don't resolve to a real evidence/outcome id in the named project. */
  invalidSupportingEvidence: MatchSupportingEvidence[];
  /** supportingEvidence refs that resolve to a real id, but aren't actually listed by any cited capability. */
  unsupportedSupportingEvidence: MatchSupportingEvidence[];
  /** requirementIds where relationship === "none" but capabilityIds/supportingEvidence weren't both empty. */
  noneRelationshipViolations: string[];
}

/**
 * The full record Aora keeps. Distinct from both analyses — this is Aora's read of how they
 * relate, never mixed into either one.
 */
export interface EvidenceMatchSet extends AnalysisResult {
  opportunityId: string;
  /** Every project whose ExperienceAnalysis was supplied to this run — NOT the candidate's full evidence library. */
  experienceProjectIds: string[];
  analyzedAt: string;
  modelUsed: string;
  /** Named distinctly from the two frozen analyzers' own `promptVersion` — this is the matcher's own, separately-versioned prompt. */
  matcherPromptVersion: string;
  validation: MatchValidation;
}

export interface EvidenceMatcher {
  readonly modelUsed: string;
  readonly matcherPromptVersion: string;
  match(opportunityAnalysis: OpportunityAnalysis, experienceAnalyses: ExperienceAnalysis[]): Promise<EvidenceMatchSet>;
}
