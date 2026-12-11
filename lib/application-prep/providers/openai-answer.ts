import OpenAI from "openai";
import { buildPrepareAnswerPrompt, PROMPT_VERSION } from "../prompt";
import { PrepareAnswerRequest, PrepareAnswerResult } from "../types";

// Same model as the frozen Analyzer/Matcher (cost-sensitive default already chosen for this
// project) — but this is its own call, its own prompt, its own module. Never routed through
// lib/analysis/ or lib/evidence-matching/, and never asks either of those modules to run again.
const MODEL = "gpt-5.6-luna";

let client: OpenAI | null = null;
function getClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error("OpenAI credentials are not configured (OPENAI_API_KEY).");
  }
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

export const APPLICATION_PREP_PROMPT_VERSION = PROMPT_VERSION;

/** A single narrow, ungrounded-content-free generation call — plain text out, no structured schema, no provenance validator (there are no source excerpts to check against; the prompt itself is the only guard against fabrication). */
export async function prepareApplicationAnswer(request: PrepareAnswerRequest): Promise<PrepareAnswerResult> {
  const { system, user } = buildPrepareAnswerPrompt(request);
  const openai = getClient();

  const response = await openai.responses.create({
    model: MODEL,
    input: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  });

  const answer = response.output_text?.trim();
  if (!answer) {
    throw new Error("OpenAI returned no answer text.");
  }

  return { answer };
}
