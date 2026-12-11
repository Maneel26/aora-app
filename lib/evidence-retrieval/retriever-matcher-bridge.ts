import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { RetrievedCandidate } from "./types";

/**
 * Experimental glue for Stage 9 only — translates a retriever's shortlist into the
 * capability-level view Matcher V2's (frozen, unmodified) prompt contract expects. The matcher
 * has never worked with raw evidence/outcome items directly; it always reasons over capabilities.
 * So: a retrieved capability item maps to itself, and a retrieved raw evidence/outcome item maps
 * to whichever capability(ies) in ITS OWN project actually cite it. This never touches the
 * frozen ExperienceAnalysis capability objects themselves — it only decides which subset of an
 * already-frozen project's capabilities gets shown to this one matcher call.
 */
export function candidatesToCapabilityIds(candidates: RetrievedCandidate[], experienceAnalyses: ExperienceAnalysis[]): Set<string> {
  const capabilityIds = new Set<string>();

  const capabilitiesByProject = new Map(experienceAnalyses.map((ea) => [ea.projectId, ea.capabilities]));
  const citingCapabilityIds = new Map<string, string[]>();
  for (const ea of experienceAnalyses) {
    for (const capability of ea.capabilities) {
      for (const ref of capability.supportingEvidence) {
        const list = citingCapabilityIds.get(`${ea.projectId}:${ref.id}`) ?? [];
        list.push(capability.id);
        citingCapabilityIds.set(`${ea.projectId}:${ref.id}`, list);
      }
    }
  }

  for (const candidate of candidates) {
    if (candidate.item.kind === "capability") {
      capabilityIds.add(candidate.item.id);
      continue;
    }
    const projectCapabilities = capabilitiesByProject.get(candidate.item.projectId) ?? [];
    const citing = citingCapabilityIds.get(`${candidate.item.projectId}:${candidate.item.id}`) ?? [];
    for (const capId of citing) {
      if (projectCapabilities.some((c) => c.id === capId)) capabilityIds.add(capId);
    }
  }

  return capabilityIds;
}

/**
 * Filters each supplied ExperienceAnalysis down to only the retrieved capabilities — the
 * capability objects themselves are untouched (same frozen shape), only which subset of a
 * project's capability LIST is shown to this matcher call changes. Projects with nothing
 * retrieved are dropped from the array entirely rather than passed in empty.
 */
export function filterExperienceAnalysesToCapabilities(
  experienceAnalyses: ExperienceAnalysis[],
  capabilityIds: Set<string>
): ExperienceAnalysis[] {
  return experienceAnalyses
    .map((ea) => ({ ...ea, capabilities: ea.capabilities.filter((c) => capabilityIds.has(c.id)) }))
    .filter((ea) => ea.capabilities.length > 0);
}
