import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { EvidenceProject } from "@/lib/experience-types";
import { AnalysisResult, ExperienceAnalysis, ExperienceAnalyzer } from "../types";
import { AnalysisResultSchema } from "../schema";
import { buildExperienceAnalysisPrompt, PROMPT_VERSION } from "../prompt";
import { validateAnalysisResult } from "../validate";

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

/** The actual API call, separated from the clean ExperienceAnalyzer interface so dev/test tooling can inspect timing and token usage. Deliberately not sharing code with the opportunity analyzer — kept logically separate. */
export async function runExperienceAnalysis(project: EvidenceProject): Promise<RawAnalysisCall> {
  const { system, user } = buildExperienceAnalysisPrompt(project);
  const openai = getClient();

  const startedAt = Date.now();
  const response = await openai.responses.parse({
    model: MODEL,
    input: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    text: { format: zodTextFormat(AnalysisResultSchema, "experience_analysis") },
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

export function toExperienceAnalysis(project: EvidenceProject, result: AnalysisResult): ExperienceAnalysis {
  const { invalidSupportingReferences, unsupportedCapabilityLabels } = validateAnalysisResult(result, project);
  return {
    ...result,
    capabilities: result.capabilities.map((capability, index) => ({ ...capability, id: `${project.id}-capability-${index}` })),
    projectId: project.id,
    analyzedAt: new Date().toISOString(),
    modelUsed: MODEL,
    promptVersion: PROMPT_VERSION,
    invalidSupportingReferences,
    unsupportedCapabilityLabels,
  };
}

export const openAiExperienceAnalyzer: ExperienceAnalyzer = {
  modelUsed: MODEL,
  promptVersion: PROMPT_VERSION,
  async analyze(project: EvidenceProject): Promise<ExperienceAnalysis> {
    const { result } = await runExperienceAnalysis(project);
    return toExperienceAnalysis(project, result);
  },
};
