export type EvidenceSourceType = "user_provided" | "cv" | "portfolio";

export interface EvidenceStatement {
  /** Stable — survives text edits, unlike array position. This is what capabilities reference. */
  id: string;
  text: string;
  sourceType: EvidenceSourceType;
  /** Where in the source it came from — e.g. the organisation on a CV ("Enyata") or a portfolio page ("Ledger+ case study"). */
  sourceDetail?: string;
  /** For CV/portfolio statements: the verbatim source text the statement was approved from (provenance). */
  sourceExcerpt?: string;
  /** When the statement was added — null when genuinely unknown (never a placeholder presented as real). */
  addedAt: string | null;
}

export interface OutcomeStatement {
  id: string;
  text: string;
  sourceType: EvidenceSourceType;
  sourceDetail?: string;
  sourceExcerpt?: string;
  addedAt: string | null;
}

export interface EvidenceProject {
  id: string;
  name: string;
  /** One-line description of what the project is. */
  product: string;
  /** Verbatim statements the user has made about what they did — facts, not inferences. */
  evidence: EvidenceStatement[];
  /** Verbatim, ideally quantifiable results — also facts. */
  outcomes: OutcomeStatement[];
  /** User-typed tags. Distinct from AI-generated capabilities — never conflate the two. */
  themes: string[];
  /** How this project entry itself was created. */
  originSourceType: EvidenceSourceType;
}

/** Small, dependency-free id generator for new evidence/outcome statements and projects. */
export function generateStatementId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Reconciles an edited {id, text} list against the original statements: existing ids keep their
 * sourceType/addedAt and just get new text; ids not present in `original` are treated as new
 * statements; ids present in `original` but missing from `edited` are deletions.
 */
export function mergeEditedStatements<T extends { id: string; text: string; sourceType: EvidenceSourceType; addedAt: string | null }>(
  original: T[],
  edited: { id: string; text: string }[]
): T[] {
  return edited.map((item) => {
    const existing = original.find((o) => o.id === item.id);
    if (existing) return { ...existing, text: item.text };
    return { id: item.id, text: item.text, sourceType: "user_provided", addedAt: new Date().toISOString() } as T;
  });
}
