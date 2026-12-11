import { EvidenceProject } from "@/lib/experience-types";
import { suggestExistingProject } from "@/lib/experience/merge";
import { ExtractionResult } from "./schema";
import { ProposedProject, StatementIssue } from "./types";

/** Case/space/punctuation-insensitive form used for provenance checks (PDF text often varies in quotes, dashes, bullets and line breaks). */
export function normaliseForMatch(s: string): string {
  return s
    .toLowerCase()
    .replace(/[‘’‚′]/g, "'")
    .replace(/[“”„″]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/[•·▪●◦]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const FIGURE = /\d[\d,.]*/g;
const digits = (s: string) => (s.match(FIGURE) ?? []).map((f) => f.replace(/[,.]+$/, "").replace(/,/g, ""));

/** Deterministic provenance checks for one proposed statement. */
export function statementIssues(text: string, excerpt: string, normalisedSource: string): StatementIssue[] {
  const issues: StatementIssue[] = [];
  if (!excerpt.trim() || !normalisedSource.includes(normaliseForMatch(excerpt))) issues.push("excerpt_not_found");
  const excerptFigures = new Set(digits(excerpt));
  if (digits(text).some((f) => !excerptFigures.has(f))) issues.push("figure_not_in_excerpt");
  return issues;
}

/** Turns the model's draft into review proposals: provenance checked, existing-project matches suggested, nothing trusted. */
export function toProposals(result: ExtractionResult, sourceText: string, projects: Pick<EvidenceProject, "id" | "name">[]): ProposedProject[] {
  const source = normaliseForMatch(sourceText);
  return result.projects
    .map((p, i) => {
      const statements = [
        ...p.evidence.map((s, j) => ({ key: `p${i}-e${j}`, kind: "evidence" as const, ...s })),
        ...p.outcomes.map((s, j) => ({ key: `p${i}-o${j}`, kind: "outcome" as const, ...s })),
      ]
        .filter((s) => s.text.trim())
        .map((s) => ({ ...s, text: s.text.trim(), sourceExcerpt: s.sourceExcerpt.trim(), issues: statementIssues(s.text, s.sourceExcerpt, source) }));
      return {
        key: `p${i}`,
        name: p.name.trim(),
        organisation: p.organisation?.trim() || null,
        role: p.role?.trim() || null,
        context: p.context.trim(),
        statements,
        suggestedProjectId: suggestExistingProject({ name: p.name, context: p.context, texts: statements.map((s) => s.text) }, projects),
      };
    })
    .filter((p) => p.name && p.statements.length > 0);
}
