import { NextResponse } from "next/server";
import { buildOpportunityIntelligence } from "@/lib/opportunity-intelligence/build-payload";
import { parseIntelligenceRequest } from "@/lib/api/request-limits";
import { findListedOpportunity } from "@/lib/jobs/listed-opportunity";

/**
 * Analysis (Analyzer V3, then Matcher V2) runs two sequential model calls; observed up to ~90s on a
 * cold role. 120s leaves headroom without leaving a runaway request open indefinitely.
 */
export const maxDuration = 120;

/**
 * Production intelligence endpoint (Opportunities drawer, Application Workspace recovery). The
 * client sends only the opportunity id. The server looks the role up on its employer's board itself
 * (supported providers + registry companies only, via each adapter's fixed endpoint) and analyses
 * THAT copy — client-supplied listing text and URLs are never used, so the route can't be made to
 * fetch arbitrary URLs or pay for analysing arbitrary text.
 *
 * AI calls happen here, server-side only — OPENAI_API_KEY never reaches the client. Error responses
 * are short, fixed messages; details go to the server log only.
 */
export async function POST(request: Request) {
  const parsed = parseIntelligenceRequest(await request.text());
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });

  const lookup = await findListedOpportunity(parsed.value.id);
  if (lookup.status === "unsupported") {
    return NextResponse.json({ error: "Aora can only analyse roles from the employer job boards it supports." }, { status: 400 });
  }
  if (lookup.status === "not_listed") {
    return NextResponse.json({ error: "This role is no longer published on the employer's job board, so Aora can't analyse it.", code: "not_listed" }, { status: 404 });
  }
  if (lookup.status === "unavailable") {
    return NextResponse.json({ error: "Aora couldn't reach the employer's job board just now." }, { status: 502 });
  }

  try {
    const payload = await buildOpportunityIntelligence(lookup.opportunity);
    return NextResponse.json(payload);
  } catch (error) {
    console.error(`[opportunity-intelligence] failed for ${lookup.opportunity.id}:`, error);
    return NextResponse.json({ error: "Aora couldn't analyse this listing just now." }, { status: 502 });
  }
}
