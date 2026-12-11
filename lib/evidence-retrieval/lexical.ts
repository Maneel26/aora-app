import { ExtractedRequirement } from "@/lib/analysis/types";
import { CandidateEvidenceIndexItem, EvidenceRetriever, RetrievalResult, RetrievedCandidate } from "./types";

const STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "of", "to", "in", "on", "for", "with", "that", "this", "is", "are",
  "as", "at", "by", "from", "be", "it", "its", "your", "you", "our", "we", "will", "their", "than",
  "into", "across", "through", "toward", "towards", "not", "but", "so", "such", "these", "those",
  "was", "were", "been", "being", "have", "has", "had", "do", "does", "did", "can", "could", "would",
  "should", "may", "might", "part", "role", "who", "what", "when", "where", "how",
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 2 && !STOPWORDS.has(token));
}

function termFrequency(tokens: string[]): Map<string, number> {
  const tf = new Map<string, number>();
  for (const token of tokens) tf.set(token, (tf.get(token) ?? 0) + 1);
  return tf;
}

function buildDocFrequency(tokenizedDocs: string[][]): Map<string, number> {
  const df = new Map<string, number>();
  for (const tokens of tokenizedDocs) {
    for (const token of new Set(tokens)) df.set(token, (df.get(token) ?? 0) + 1);
  }
  return df;
}

function idf(token: string, df: Map<string, number>, totalDocs: number): number {
  return Math.log((totalDocs + 1) / ((df.get(token) ?? 0) + 1)) + 1;
}

function tfidfVector(tokens: string[], df: Map<string, number>, totalDocs: number): Map<string, number> {
  const tf = termFrequency(tokens);
  const vector = new Map<string, number>();
  for (const [token, count] of tf) vector.set(token, count * idf(token, df, totalDocs));
  return vector;
}

function cosineSimilarity(a: Map<string, number>, b: Map<string, number>): number {
  let dot = 0;
  for (const [token, weight] of a) {
    const other = b.get(token);
    if (other) dot += weight * other;
  }
  const magnitude = (v: Map<string, number>) => Math.sqrt([...v.values()].reduce((sum, w) => sum + w * w, 0));
  const denom = magnitude(a) * magnitude(b);
  return denom === 0 ? 0 : dot / denom;
}

function requirementQueryText(requirement: ExtractedRequirement): string {
  return [requirement.summary, ...requirement.sourceExcerpts].join(" ");
}

/** Token/TF-IDF cosine similarity over evidence, outcome, and capability text. No embeddings, no external calls. */
export function retrieveLexical(
  requirement: ExtractedRequirement,
  index: CandidateEvidenceIndexItem[],
  topK: number
): RetrievalResult {
  const tokenizedDocs = index.map((item) => tokenize(item.text));
  const df = buildDocFrequency(tokenizedDocs);
  const totalDocs = index.length;

  const queryVector = tfidfVector(tokenize(requirementQueryText(requirement)), df, totalDocs);

  const scored = index.map((item, i) => ({
    item,
    score: cosineSimilarity(queryVector, tfidfVector(tokenizedDocs[i], df, totalDocs)),
  }));

  scored.sort((a, b) => b.score - a.score);

  const candidates: RetrievedCandidate[] = scored.slice(0, topK).map((entry, i) => ({
    item: entry.item,
    rank: i + 1,
    score: entry.score,
    matchedBy: ["lexical"],
  }));

  return { method: "lexical", requirementId: requirement.id, candidates };
}

export const lexicalRetriever: EvidenceRetriever = {
  method: "lexical",
  retrieve: retrieveLexical,
};
