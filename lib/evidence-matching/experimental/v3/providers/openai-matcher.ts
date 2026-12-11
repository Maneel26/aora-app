// RESEARCH-ONLY — Stage 8's Matcher V3. See ../types.ts for context. Not used by production —
// the live lib/evidence-matching/providers/openai-matcher.ts is the frozen Matcher V2.
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { OpportunityAnalysis } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { AnalysisResult, EvidenceMatchSet, EvidenceMatcher } from "../types";
import { AnalysisResultSchema } from "../schema";
import { buildMatchPrompt, MATCHER_PROMPT_VERSION } from "../prompt";
import { validateMatches } from "../validate";

const MODEL = "gpt-5.6-luna";

// Per official OpenAI pricing at the time this was written — verify before relying on this for real billing.
const PRICE_PER_MTOK = { input: 0.2, output: 1.2 };

export function estimateCostUsd(usage: { inputTokens: number | null; outputTokens: number | null }): number | null {
  if (usage.inputTokens == null || usage.outputTokens == null) return null;
  return (usage.inputTokens * PRICE_PER_MTOK.input + usage.outputTokens * PRICE_PER_MTOK.output) / 1_000_000;
}

export interface RawMatchCall {
  result: AnalysisResult;
  usage: { inputTokens: number | null; outputTokens: number | null };
  latencyMs: number;
}

let client: OpenAI | null = null;
function getClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OpenAI credentials are not configured (OPENAI_API_KEY).");
  }
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

/** The actual API call, separated from the clean EvidenceMatcher interface for dev/test diagnostics. Deliberately not sharing code with the other two analyzers — kept logically separate. */
export async function runMatch(
  opportunityAnalysis: OpportunityAnalysis,
  experienceAnalyses: ExperienceAnalysis[]
): Promise<RawMatchCall> {
  const { system, user } = buildMatchPrompt(opportunityAnalysis, experienceAnalyses);
  const openai = getClient();

  const startedAt = Date.now();
  const response = await openai.responses.parse({
    model: MODEL,
    input: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    text: { format: zodTextFormat(AnalysisResultSchema, "evidence_match_set") },
  });
  const latencyMs = Date.now() - startedAt;

  const result = response.output_parsed;
  if (!result) {
    throw new Error("OpenAI returned no parsed structured output.");
  }

  return {
    result,
    usage: {
      inputTokens: response.usage?.input_tokens ?? null,
      outputTokens: response.usage?.output_tokens ?? null,
    },
    latencyMs,
  };
}

export function toEvidenceMatchSet(
  opportunityAnalysis: OpportunityAnalysis,
  experienceAnalyses: ExperienceAnalysis[],
  result: AnalysisResult
): EvidenceMatchSet {
  return {
    ...result,
    opportunityId: opportunityAnalysis.opportunityId,
    experienceProjectIds: experienceAnalyses.map((ea) => ea.projectId),
    analyzedAt: new Date().toISOString(),
    modelUsed: MODEL,
    matcherPromptVersion: MATCHER_PROMPT_VERSION,
    validation: validateMatches(result, opportunityAnalysis, experienceAnalyses),
  };
}

export const openAiEvidenceMatcher: EvidenceMatcher = {
  modelUsed: MODEL,
  matcherPromptVersion: MATCHER_PROMPT_VERSION,
  async match(opportunityAnalysis: OpportunityAnalysis, experienceAnalyses: ExperienceAnalysis[]): Promise<EvidenceMatchSet> {
    const { result } = await runMatch(opportunityAnalysis, experienceAnalyses);
    return toEvidenceMatchSet(opportunityAnalysis, experienceAnalyses, result);
  },
};
