import { AnalysisResult } from "./types";

/**
 * Checks every requirement/role-context excerpt against the real source text. Returns the
 * excerpts that failed — i.e. aren't verbatim substrings of what the employer actually wrote.
 * Nothing is dropped or corrected here; this only detects and exposes.
 */
export function findInvalidSourceExcerpts(result: AnalysisResult, sourceText: string): string[] {
  const text = sourceText ?? "";
  const invalid: string[] = [];

  for (const requirement of result.requirements) {
    for (const excerpt of requirement.sourceExcerpts) {
      if (!text.includes(excerpt)) invalid.push(excerpt);
    }
  }

  for (const context of result.roleContext) {
    for (const excerpt of context.sourceExcerpts) {
      if (!text.includes(excerpt)) invalid.push(excerpt);
    }
  }

  return invalid;
}
