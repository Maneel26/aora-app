import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { ExtractionResult, ExtractionResultSchema } from "../schema";
import { buildExtractionPrompt } from "../prompt";
import { ExtractionSourceType } from "../types";

const MODEL = "gpt-5.6-luna";

let client: OpenAI | null = null;
function getClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) throw new Error("OpenAI credentials are not configured (OPENAI_API_KEY).");
  if (!client) client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  return client;
}

/** One fixed-prompt, schema-enforced call. The result is a draft for review — see ../validate.ts. */
export async function extractExperience(source: ExtractionSourceType, text: string): Promise<ExtractionResult> {
  const { system, user } = buildExtractionPrompt(source, text);
  const response = await getClient().responses.parse({
    model: MODEL,
    input: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    text: { format: zodTextFormat(ExtractionResultSchema, "experience_extraction") },
  });
  if (!response.output_parsed) throw new Error("OpenAI returned no parsed structured output.");
  return response.output_parsed;
}
