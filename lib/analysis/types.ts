import { Opportunity } from "@/lib/types";

export type RoleClassification = "digital_product_design" | "adjacent" | "not_relevant" | "uncertain";

export type AnalysisCoverage = "full" | "partial";

/** What the requirement is ABOUT — never conflated with how mandatory it is. */
export type RequirementCategory =
  | "seniority"
  | "domain"
  | "responsibility"
  | "tool"
  | "interaction_design"
  | "visual_ui"
  | "design_system"
  | "collaboration"
  | "technical"
  | "ai"
  | "research"
  | "prototyping"
  | "leadership"
  | "other";

export type RequirementImportance = "required" | "preferred" | "unclear";

/** The shape the model itself produces for one requirement — no id yet. */
export interface RequirementDraft {
  category: RequirementCategory;
  summary: string;
  /** Every factual concept in `summary` must trace back to at least one of these — verbatim, kept short. */
  sourceExcerpts: string[];
  importance: RequirementImportance;
}

/** The final shape used once wrapped into an OpportunityAnalysis. */
export interface ExtractedRequirement extends RequirementDraft {
  /** Assigned by Aora after parsing (index-based, scoped to this analysis) — never produced by the model. Lets other modules (e.g. matching) reference a specific requirement without copying its text. */
  id: string;
}

export type RoleContextAspect = "product_domain" | "company_context" | "team_context" | "working_environment";

/**
 * What the listing says about the ROLE/COMPANY itself — never a candidate requirement.
 * "This product is an AI platform" belongs here; "you must have AI platform experience" would
 * belong in requirements, but only if the listing actually said that about the candidate.
 */
export interface RoleContextItem {
  aspect: RoleContextAspect;
  summary: string;
  sourceExcerpts: string[];
}

export type SponsorshipMentionStatus = "confirmed" | "unavailable" | "not_stated";

/** Where a piece of classification evidence came from — Aora's own metadata, or the employer's actual text. */
export type EvidenceSource = "metadata" | "listing_text";

export interface ClassificationEvidence {
  text: string;
  source: EvidenceSource;
}

/**
 * What the model itself produces — no provenance fields Aora is responsible for.
 * The analyzer wraps this with opportunityId/analyzedAt/modelUsed/promptVersion/analysisCoverage.
 */
export interface AnalysisResult {
  roleClassification: {
    value: RoleClassification;
    evidence: ClassificationEvidence[];
  };
  roleContext: RoleContextItem[];
  requirements: RequirementDraft[];
  sponsorshipMention: {
    status: SponsorshipMentionStatus;
    evidence?: string | null;
  };
}

/**
 * The full record Aora keeps. Distinct from Opportunity — this is what Aora inferred
 * about the job, never mixed into the data Aora retrieved.
 */
export interface OpportunityAnalysis extends Omit<AnalysisResult, "requirements"> {
  requirements: ExtractedRequirement[];
  opportunityId: string;
  analyzedAt: string;
  modelUsed: string;
  promptVersion: string;
  analysisCoverage: AnalysisCoverage;
  /**
   * Excerpts the model returned that are NOT verbatim substrings of the real sourceText —
   * computed deterministically by Aora, not the model. Never silently dropped or replaced;
   * exposed here so bad provenance is visible instead of trusted.
   */
  invalidSourceExcerpts: string[];
}

export interface OpportunityAnalyzer {
  readonly modelUsed: string;
  readonly promptVersion: string;
  analyze(opportunity: Opportunity): Promise<OpportunityAnalysis>;
}
