import OpenAI from "openai";
import { loadCachedJson, saveCachedJson } from "@/lib/dev-cache";

const EMBEDDING_MODEL = "text-embedding-3-small";
const CACHE_NAME = "evidence-retrieval-embeddings";

let client: OpenAI | null = null;
function getClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OpenAI credentials are not configured (OPENAI_API_KEY).");
  }
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

type EmbeddingCache = Record<string, number[]>;

/**
 * Embeddings for a fixed, tiny evidence library are stable enough to cache by their own text —
 * avoids re-embedding the same ~30 items on every experiment run. Dev/test only, same convention
 * as the rest of .dev-analysis-cache.
 */
export async function getEmbeddings(texts: string[]): Promise<number[][]> {
  const cache: EmbeddingCache = (await loadCachedJson<EmbeddingCache>(CACHE_NAME)) ?? {};
  const uncached = texts.filter((text) => !(text in cache));

  if (uncached.length > 0) {
    const openai = getClient();
    const response = await openai.embeddings.create({ model: EMBEDDING_MODEL, input: uncached });
    uncached.forEach((text, i) => {
      cache[text] = response.data[i].embedding;
    });
    await saveCachedJson(CACHE_NAME, cache);
  }

  return texts.map((text) => cache[text]);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  const denom = Math.sqrt(magA) * Math.sqrt(magB);
  return denom === 0 ? 0 : dot / denom;
}
