import { RoleContextAspect, SponsorshipMentionStatus } from "@/lib/analysis/types";
import { MatchRelationship } from "@/lib/evidence-matching/types";

/** A single resolved, factual candidate statement — always literal EvidenceStatement/OutcomeStatement text. */
export interface EvidenceItemPayload {
  /** The statement's own stable id — for React keys and for verifying it resolves to real data, not a relationship reference. */
  id: string;
  type: "evidence" | "outcome";
  projectId: string;
  projectName: string;
  text: string;
}

export interface RequirementEvidencePayload {
  id: string;
  summary: string;
  /**
   * The matcher's own qualitative relationship judgement for this requirement — direct/related/
   * limited/none. Re-added at Stage 16 (explicit product decision, reversing the Stage 10A
   * exclusion) specifically so the UI can preserve the matcher's real nuance instead of collapsing
   * every non-empty evidence list into one undifferentiated "has evidence" signal. `null` only
   * when the matcher produced no entry at all for this requirement (shouldn't normally happen).
   * This is a label, never a score — never render it as a percentage, count, or coloured rating.
   */
  relationship: MatchRelationship | null;
  /** Full deduplicated list in the matcher's returned order — the client caps the visible count, not the server. */
  evidence: EvidenceItemPayload[];
}

export interface RoleContextItemPayload {
  aspect: RoleContextAspect;
  summary: string;
}

export interface SponsorshipPayload {
  status: SponsorshipMentionStatus;
  evidence: string | null;
}

/**
 * What the drawer actually receives. Still deliberately excludes: matcher explanations,
 * capability ids, validation diagnostics, model name, prompt version, and token/cost figures —
 * all internal research/ops concepts, never client-facing. `RequirementEvidencePayload.relationship`
 * is the one Stage 10A exclusion reinstated at Stage 16, as a plain qualitative label only — see
 * its own doc comment for why, and never let it be read as a score.
 */
export type OpportunityIntelligencePayload =
  | {
      status: "available";
      analysisCoverage: "full" | "partial";
      requirements: RequirementEvidencePayload[];
      roleContext: RoleContextItemPayload[];
      sponsorship: SponsorshipPayload;
    }
  | {
      status: "unavailable";
      /** Why requirements/evidence weren't produced — mirrors OpportunityAnalysis.roleClassification.value for the two non-matchable cases. */
      reason: "not_relevant" | "uncertain";
      /** Sponsorship detection doesn't depend on role classification, so it's still surfaced here. */
      analysisCoverage: "full" | "partial";
      sponsorship: SponsorshipPayload;
    };
