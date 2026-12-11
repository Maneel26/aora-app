import { ExtractedRequirement } from "@/lib/analysis/types";
import { CandidateEvidenceIndexItem, EvidenceRetriever, RetrievalResult, RetrievedCandidate } from "./types";
import { getEmbeddings, cosineSimilarity } from "./providers/openai-embeddings";

function requirementQueryText(requirement: ExtractedRequirement): string {
  return [requirement.summary, ...requirement.sourceExcerpts].join(" ");
}

/** Requirement and evidence/outcome/capability text ranked by embedding cosine similarity. */
export async function retrieveSemantic(
  requirement: ExtractedRequirement,
  index: CandidateEvidenceIndexItem[],
  topK: number
): Promise<RetrievalResult> {
  const texts = [requirementQueryText(requirement), ...index.map((item) => item.text)];
  const embeddings = await getEmbeddings(texts);
  const [queryEmbedding, ...itemEmbeddings] = embeddings;

  const scored = index.map((item, i) => ({ item, score: cosineSimilarity(queryEmbedding, itemEmbeddings[i]) }));
  scored.sort((a, b) => b.score - a.score);

  const candidates: RetrievedCandidate[] = scored.slice(0, topK).map((entry, i) => ({
    item: entry.item,
    rank: i + 1,
    score: entry.score,
    matchedBy: ["semantic"],
  }));

  return { method: "semantic", requirementId: requirement.id, candidates };
}

export const semanticRetriever: EvidenceRetriever = {
  method: "semantic",
  retrieve: retrieveSemantic,
};
