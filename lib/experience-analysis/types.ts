import { EvidenceProject } from "@/lib/experience-types";

export type SupportingReferenceType = "evidence" | "outcome";

export interface SupportingReference {
  type: SupportingReferenceType;
  id: string;
}

/** The shape the model itself produces for one capability — no id yet. */
export interface CapabilityDraft {
  label: string;
  /** Must read as Aora's interpretation ("this suggests...") — never a stronger factual claim than the evidence itself makes. */
  description: string;
  /** Must be non-empty — a capability with no supporting reference isn't valid. */
  supportingEvidence: SupportingReference[];
}

/** The final shape used once wrapped into an ExperienceAnalysis. */
export interface Capability extends CapabilityDraft {
  /** Assigned by Aora after parsing, prefixed by project id so it stays unique once multiple projects are matched at once — never produced by the model. */
  id: string;
}

/** What the model itself produces. */
export interface AnalysisResult {
  capabilities: CapabilityDraft[];
}

/**
 * The full record Aora keeps. Distinct from EvidenceProject — this is what Aora inferred,
 * never mixed into the facts the candidate provided.
 */
export interface ExperienceAnalysis extends Omit<AnalysisResult, "capabilities"> {
  capabilities: Capability[];
  projectId: string;
  analyzedAt: string;
  modelUsed: string;
  promptVersion: string;
  /** References that don't resolve to a real evidence/outcome id, or whose type/id disagree — exposed, never silently dropped. */
  invalidSupportingReferences: SupportingReference[];
  /** Labels of capabilities that ended up with zero *valid* supporting evidence — these should not be treated as trustworthy. */
  unsupportedCapabilityLabels: string[];
}

export interface ExperienceAnalyzer {
  readonly modelUsed: string;
  readonly promptVersion: string;
  analyze(project: EvidenceProject): Promise<ExperienceAnalysis>;
}
