export interface PrepareAnswerRequest {
  question: string;
  opportunityTitle: string;
  opportunityCompany: string | null;
  /** Requirement summaries only — never the raw source text, same client-safe boundary as OpportunityIntelligencePayload. */
  requirementSummaries: string[];
  /** Evidence/outcome text already resolved and matched by the frozen Evidence Matcher — never re-matched here. */
  evidenceSnippets: string[];
  /** From the user's own Search Brief — only the parts relevant to "why this role", never fabricated. */
  interestedThemes: string[];
}

export interface PrepareAnswerResult {
  answer: string;
}
