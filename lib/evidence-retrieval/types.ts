import { ExtractedRequirement } from "@/lib/analysis/types";

/**
 * A single retrievable item drawn from the candidate's existing, frozen evidence library.
 * This is a different VIEW of existing evidence/outcomes/capabilities — never a new AI analysis
 * layer, and never a new claim. "capability" items already carry AI interpretation (from the
 * frozen ExperienceAnalysis), so their provenance is exposed via `supportingEvidence` rather than
 * hidden behind the summarised `text`.
 */
export type CandidateEvidenceKind = "evidence" | "outcome" | "capability";

export interface CandidateEvidenceIndexItem {
  id: string;
  projectId: string;
  projectName: string;
  kind: CandidateEvidenceKind;
  text: string;
  /** Present only for "capability" items — the real evidence/outcome ids the capability rolls up. */
  supportingEvidence?: { type: "evidence" | "outcome"; id: string }[];
}

/** One retrieved candidate, with enough provenance to trace back to why it was ranked here. */
export interface RetrievedCandidate {
  item: CandidateEvidenceIndexItem;
  rank: number;
  score: number;
  /** Which retrieval method(s) surfaced this candidate — relevant for the hybrid method. */
  matchedBy: ("lexical" | "semantic")[];
}

export interface RetrievalResult {
  method: "lexical" | "semantic" | "hybrid";
  requirementId: string;
  candidates: RetrievedCandidate[];
}

/**
 * A retriever's only job: given a requirement and the flattened index, propose which existing
 * evidence MIGHT help evaluate it. It never classifies a relationship, never judges proficiency,
 * and never produces a final explanation — that stays Matcher V2's job entirely.
 */
export interface EvidenceRetriever {
  readonly method: "lexical" | "semantic" | "hybrid";
  retrieve(
    requirement: ExtractedRequirement,
    index: CandidateEvidenceIndexItem[],
    topK: number
  ): Promise<RetrievalResult> | RetrievalResult;
}
