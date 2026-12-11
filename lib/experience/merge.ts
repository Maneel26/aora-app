import { EvidenceProject } from "@/lib/experience-types";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+]+/g, " ").trim();
const containsWord = (haystack: string, needle: string) => needle.length >= 3 && ` ${norm(haystack)} `.includes(` ${norm(needle)} `);

/**
 * Suggests the existing project a proposal probably describes — deterministic, never applied on its
 * own: the reviewer chooses Add to / Create as new / Ignore. A match is the same project name, or an
 * existing project's name appearing in the proposal's name, context or source text.
 */
export function suggestExistingProject(proposal: { name: string; context: string; texts: string[] }, projects: Pick<EvidenceProject, "id" | "name">[]): string | null {
  const name = norm(proposal.name);
  const exact = projects.find((p) => norm(p.name) === name);
  if (exact) return exact.id;
  const inName = projects.find((p) => containsWord(proposal.name, p.name));
  if (inName) return inName.id;
  const body = [proposal.context, ...proposal.texts].join(" ");
  const mentioned = projects.filter((p) => containsWord(body, p.name));
  return mentioned.length === 1 ? mentioned[0].id : null;
}
