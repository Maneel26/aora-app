/**
 * CV / portfolio extraction (authoring only). The model PROPOSES; nothing here is trusted evidence
 * until Emmanuel approves it in the review step. Every proposed statement carries the verbatim
 * source excerpt it came from, checked deterministically against the source text.
 */

export type ExtractionSourceType = "cv" | "portfolio";

/** Deterministic checks — exposed in review (and unticked by default), never silently dropped or repaired. */
export type StatementIssue = "excerpt_not_found" | "figure_not_in_excerpt";

export interface ProposedStatement {
  key: string;
  kind: "evidence" | "outcome";
  text: string;
  sourceExcerpt: string;
  issues: StatementIssue[];
}

export interface ProposedProject {
  key: string;
  name: string;
  /** Employer / client named in the source, when stated — becomes the statement's sourceDetail on a CV. */
  organisation: string | null;
  role: string | null;
  context: string;
  statements: ProposedStatement[];
  /** An existing project this probably belongs to (deterministic name match) — a suggestion only. */
  suggestedProjectId: string | null;
}

export interface ExtractionResponse {
  sourceType: ExtractionSourceType;
  /** CV: file name; portfolio: page URL. */
  sourceRef: string;
  /** Portfolio: the page title (used as sourceDetail); CV: "Name — Headline" when the CV states them. */
  sourceTitle: string | null;
  proposals: ProposedProject[];
}
