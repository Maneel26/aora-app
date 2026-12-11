import { EvidenceProject } from "@/lib/experience-types";

/**
 * A deterministic fingerprint of exactly what the Experience Analyzer reads for a project (its name,
 * description, and each evidence/outcome id + text — see lib/experience-analysis/prompt.ts). If any
 * of it changes, the stored analysis is stale. Pure JS (two FNV-1a passes) so it runs anywhere.
 */
export function projectFingerprint(project: Pick<EvidenceProject, "name" | "product" | "evidence" | "outcomes">): string {
  const input = JSON.stringify({
    name: project.name,
    product: project.product,
    evidence: project.evidence.map((s) => [s.id, s.text]),
    outcomes: project.outcomes.map((s) => [s.id, s.text]),
  });
  let a = 0x811c9dc5;
  let b = 0x01000193 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x5bd1e995) >>> 0;
  }
  return `fp-${a.toString(16).padStart(8, "0")}${b.toString(16).padStart(8, "0")}`;
}

/** Projects whose analysis is missing or was produced from different content. */
export function staleProjectIds(projects: EvidenceProject[], analyses: { projectId: string; statementsFingerprint: string }[]): string[] {
  return projects.filter((p) => analyses.find((a) => a.projectId === p.id)?.statementsFingerprint !== projectFingerprint(p)).map((p) => p.id);
}
