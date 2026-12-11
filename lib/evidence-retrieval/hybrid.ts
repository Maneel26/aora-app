import { ExtractedRequirement } from "@/lib/analysis/types";
import { CandidateEvidenceIndexItem, EvidenceRetriever, RetrievalResult, RetrievedCandidate } from "./types";
import { retrieveLexical } from "./lexical";
import { retrieveSemantic } from "./semantic";

// Standard Reciprocal Rank Fusion constant — dampens the influence of any single rank position
// without needing to normalise or calibrate lexical/semantic scores against each other.
const RRF_K = 60;

/**
 * Combines lexical and semantic rankings via Reciprocal Rank Fusion rather than a weighted score
 * blend — avoids having to calibrate a TF-IDF cosine score against an embedding cosine score,
 * which aren't on comparable scales to begin with.
 */
export async function retrieveHybrid(
  requirement: ExtractedRequirement,
  index: CandidateEvidenceIndexItem[],
  topK: number,
  poolSize = 15
): Promise<RetrievalResult> {
  const [lexicalResult, semanticResult] = await Promise.all([
    retrieveLexical(requirement, index, poolSize),
    retrieveSemantic(requirement, index, poolSize),
  ]);

  const rrfScores = new Map<string, { item: CandidateEvidenceIndexItem; score: number; matchedBy: Set<"lexical" | "semantic"> }>();

  const applyRanking = (result: RetrievalResult, method: "lexical" | "semantic") => {
    for (const candidate of result.candidates) {
      const entry = rrfScores.get(candidate.item.id) ?? { item: candidate.item, score: 0, matchedBy: new Set<"lexical" | "semantic">() };
      entry.score += 1 / (RRF_K + candidate.rank);
      entry.matchedBy.add(method);
      rrfScores.set(candidate.item.id, entry);
    }
  };

  applyRanking(lexicalResult, "lexical");
  applyRanking(semanticResult, "semantic");

  const scored = [...rrfScores.values()].sort((a, b) => b.score - a.score);

  const candidates: RetrievedCandidate[] = scored.slice(0, topK).map((entry, i) => ({
    item: entry.item,
    rank: i + 1,
    score: entry.score,
    matchedBy: [...entry.matchedBy],
  }));

  return { method: "hybrid", requirementId: requirement.id, candidates };
}

export const hybridRetriever: EvidenceRetriever = {
  method: "hybrid",
  retrieve: (requirement, index, topK) => retrieveHybrid(requirement, index, topK),
};
