import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { Opportunity } from "@/lib/types";
import { AnalysisResult, OpportunityAnalysis, OpportunityAnalyzer } from "../types";
import { AnalysisResultSchema } from "../schema";
import { buildAnalysisPrompt, PROMPT_VERSION } from "../prompt";
import { findInvalidSourceExcerpts } from "../validate";

const MODEL = "gpt-5.6-luna";

// Per official OpenAI pricing at the time this was written — verify before relying on this for real billing.
const PRICE_PER_MTOK = { input: 0.2, output: 1.2 };

export function estimateCostUsd(usage: { inputTokens: number | null; outputTokens: number | null }): number | null {
  if (usage.inputTokens == null || usage.outputTokens == null) return null;
  return (usage.inputTokens * PRICE_PER_MTOK.input + usage.outputTokens * PRICE_PER_MTOK.output) / 1_000_000;
}

export interface RawAnalysisCall {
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

/**
 * The actual API call, exposed separately from the clean OpportunityAnalyzer interface so dev/test
 * tooling can inspect timing and token usage without polluting the production contract.
 * `sourceTextOverride` is forwarded to buildAnalysisPrompt unchanged — see its doc comment.
 */
export async function runOpenAiAnalysis(opportunity: Opportunity, sourceTextOverride?: string): Promise<RawAnalysisCall> {
  const { system, user } = buildAnalysisPrompt(opportunity, sourceTextOverride);
  const openai = getClient();

  const startedAt = Date.now();
  const response = await openai.responses.parse({
    model: MODEL,
    input: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    text: { format: zodTextFormat(AnalysisResultSchema, "opportunity_analysis") },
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

/**
 * `options.sourceText`/`options.analysisCoverage` let a caller tell this function what was
 * ACTUALLY fed to the model and how complete it was — needed once source text can come from
 * enrichment (lib/enrichment/) rather than always being `opportunity.description`. Omitted, this
 * behaves exactly as before (validates excerpts against, and derives coverage from, the Adzuna
 * description) — every existing call site keeps working unchanged. This is orchestration/input
 * plumbing only: V3's classification/requirement/importance rules are untouched, and coverage is
 * still never claimed as "full" without a concrete reason to believe the source actually is.
 */
export function toOpportunityAnalysis(
  opportunity: Opportunity,
  result: AnalysisResult,
  options?: { sourceText?: string; analysisCoverage?: "full" | "partial" }
): OpportunityAnalysis {
  const sourceText = options?.sourceText ?? opportunity.description ?? "";
  return {
    ...result,
    requirements: result.requirements.map((requirement, index) => ({ ...requirement, id: `requirement-${index}` })),
    opportunityId: opportunity.id,
    analyzedAt: new Date().toISOString(),
    modelUsed: MODEL,
    promptVersion: PROMPT_VERSION,
    analysisCoverage: options?.analysisCoverage ?? (opportunity.descriptionType === "full" ? "full" : "partial"),
    invalidSourceExcerpts: findInvalidSourceExcerpts(result, sourceText),
  };
}

export const openAiAnalyzer: OpportunityAnalyzer = {
  modelUsed: MODEL,
  promptVersion: PROMPT_VERSION,
  async analyze(opportunity: Opportunity): Promise<OpportunityAnalysis> {
    const { result } = await runOpenAiAnalysis(opportunity);
    return toOpportunityAnalysis(opportunity, result);
  },
};
