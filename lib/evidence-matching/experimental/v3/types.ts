// RESEARCH-ONLY — Stage 8's Matcher V3. Not used by production. Preserved verbatim from the live
// module before Stage 10A Step 0 reverted lib/evidence-matching/ back to the frozen Matcher V2
// (Stage 6C/7). Kept runnable/inspectable for the case-study history — see PROJECT_STATUS.md.
import { OpportunityAnalysis } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";

export type MatchRelationship = "direct" | "related" | "limited" | "none";

export interface MatchSupportingEvidence {
  projectId: string;
  type: "evidence" | "outcome";
  id: string;
}

/**
 * One substantive dimension of a requirement (e.g. "problem framing", "validated outcome") and
 * which project(s) the FINAL selected evidence actually covers it with. This is a concise,
 * user-safe description of what the selection covers — never a reasoning trace — produced so
 * evidence selection can be inspected in dev/test tooling without exposing chain-of-thought.
 */
export interface RequirementFacetCoverage {
  facet: string;
  projectIds: string[];
}

/**
 * Dev/evaluation-only diagnostics for V3's evidence-selection step. Deliberately never rendered
 * in production UI — see providers/openai-matcher.ts and the dev match routes for where this is
 * surfaced instead.
 */
export interface SelectionSummary {
  /** Short, concise phrases naming what the requirement substantively asks for — not reasoning. */
  requirementFacets: string[];
  /** Which facets the FINAL (already-minimized) selected evidence covers, and from which project(s). */
  selectedCoverage: RequirementFacetCoverage[];
}

/** The shape the model itself produces for one requirement's match — no validation fields yet. */
export interface MatchDraft {
  requirementId: string;
  relationship: MatchRelationship;
  capabilityIds: string[];
  /** Must be a subset of the evidence/outcome ids actually listed on the cited capabilities — checked, not trusted. */
  supportingEvidence: MatchSupportingEvidence[];
  /** Dev/evaluation-only. Describes what the final selection covers — never the model's private reasoning. */
  selectionSummary: SelectionSummary;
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
  /** requirementIds where relationship === "none" but capabilityIds/supportingEvidence/selectionSummary.selectedCoverage weren't all empty. */
  noneRelationshipViolations: string[];
  /** selectionSummary.selectedCoverage projectIds that don't match any supplied ExperienceAnalysis.projectId — named by the requirementId they appeared under. */
  invalidSelectionSummaryProjectIds: { requirementId: string; projectId: string }[];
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
