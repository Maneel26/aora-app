import { NextResponse } from "next/server";
import { prepareApplicationAnswer } from "@/lib/application-prep/providers/openai-answer";
import { parsePrepareAnswerRequest } from "@/lib/api/request-limits";

/**
 * Narrow, single-purpose endpoint for the Application Workspace's Questions tab — entirely separate
 * from /api/opportunities/intelligence. Takes only already-computed, client-safe material
 * (requirement summaries, matched evidence text) plus the question; never re-runs the analyzer or
 * matcher, never sees the raw job description. Input is bounded (lib/api/request-limits.ts) and
 * rejected, not truncated, when it's over the limits.
 */
export async function POST(request: Request) {
  const parsed = parsePrepareAnswerRequest(await request.text());
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });

  try {
    const result = await prepareApplicationAnswer(parsed.value);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[application-prep] failed:", error);
    return NextResponse.json({ error: "Aora couldn't draft an answer just now." }, { status: 502 });
  }
}
