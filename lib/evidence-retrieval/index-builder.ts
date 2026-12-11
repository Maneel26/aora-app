import { EvidenceProject } from "@/lib/experience-types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { CandidateEvidenceIndexItem } from "./types";

/**
 * Builds a flattened, retrievable view of the candidate's existing evidence library.
 * Deterministic — no model call, no new claims. Every item is either a verbatim
 * evidence/outcome statement (from the frozen EvidenceProject) or an already-frozen
 * capability (from the frozen ExperienceAnalysis), never anything generated fresh here.
 */
export function buildCandidateEvidenceIndex(
  projects: EvidenceProject[],
  experienceAnalyses: ExperienceAnalysis[]
): CandidateEvidenceIndexItem[] {
  const analysisByProjectId = new Map(experienceAnalyses.map((ea) => [ea.projectId, ea]));
  const items: CandidateEvidenceIndexItem[] = [];

  for (const project of projects) {
    for (const evidence of project.evidence) {
      items.push({ id: evidence.id, projectId: project.id, projectName: project.name, kind: "evidence", text: evidence.text });
    }
    for (const outcome of project.outcomes) {
      items.push({ id: outcome.id, projectId: project.id, projectName: project.name, kind: "outcome", text: outcome.text });
    }

    const analysis = analysisByProjectId.get(project.id);
    if (!analysis) continue;
    for (const capability of analysis.capabilities) {
      items.push({
        id: capability.id,
        projectId: project.id,
        projectName: project.name,
        kind: "capability",
        text: `${capability.label}. ${capability.description}`,
        supportingEvidence: capability.supportingEvidence,
      });
    }
  }

  return items;
}
