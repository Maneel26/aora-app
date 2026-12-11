import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { CandidateEvidenceIndexItem, RetrievedCandidate } from "./types";

/**
 * An outcome must never surface without the activity it's a result of, and an activity that has
 * a measured outcome shouldn't lose it just because the outcome ranked lower on its own. Rather
 * than inventing a link, this reuses the ONE link that already exists and is frozen: a
 * capability's own `supportingEvidence` list, which is where the ExperienceAnalyzer already
 * grouped an evidence statement with the outcome(s) that resulted from it. If a retrieved
 * candidate (evidence, outcome, or capability) is backed by a capability that also cites other
 * evidence/outcome ids, this pulls those companions in too — no new facts, just completing an
 * already-established pairing that ranking alone might have split up.
 */
export function preserveEvidenceOutcomePairs(
  candidates: RetrievedCandidate[],
  index: CandidateEvidenceIndexItem[],
  experienceAnalyses: ExperienceAnalysis[]
): RetrievedCandidate[] {
  const itemById = new Map(index.map((item) => [item.id, item]));
  const present = new Set(candidates.map((c) => c.item.id));
  const added: RetrievedCandidate[] = [];

  const capabilitiesById = new Map(experienceAnalyses.flatMap((ea) => ea.capabilities.map((c) => [c.id, c] as const)));

  // Capabilities that cite a given evidence/outcome id — the reverse of Capability.supportingEvidence.
  const capabilitiesCiting = new Map<string, string[]>();
  for (const ea of experienceAnalyses) {
    for (const capability of ea.capabilities) {
      for (const ref of capability.supportingEvidence) {
        const list = capabilitiesCiting.get(ref.id) ?? [];
        list.push(capability.id);
        capabilitiesCiting.set(ref.id, list);
      }
    }
  }

  const companionIdsFor = (item: CandidateEvidenceIndexItem): string[] => {
    if (item.kind === "capability") {
      return (item.supportingEvidence ?? []).map((ref) => ref.id);
    }
    // Raw evidence/outcome item — find companions via any capability that cites it.
    const citingCapabilityIds = capabilitiesCiting.get(item.id) ?? [];
    return citingCapabilityIds.flatMap((capId) => capabilitiesById.get(capId)?.supportingEvidence.map((ref) => ref.id) ?? []);
  };

  for (const candidate of candidates) {
    for (const companionId of companionIdsFor(candidate.item)) {
      if (present.has(companionId)) continue;
      const companionItem = itemById.get(companionId);
      if (!companionItem) continue;
      present.add(companionId);
      added.push({
        item: companionItem,
        rank: candidate.rank,
        score: candidate.score,
        matchedBy: candidate.matchedBy,
      });
    }
  }

  return [...candidates, ...added];
}
