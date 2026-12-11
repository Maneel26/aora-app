import { NextResponse } from "next/server";
import { SearchPreferences } from "@/lib/profile-types";
import { sanitizePreferences } from "@/lib/search-preferences/storage";
import { discoverOpportunities } from "@/lib/discovery/discover-opportunities";

/**
 * Discovery endpoint — the client-side counterpart to app/page.tsx's old hardcoded server-side
 * fetch. Search Brief preferences live in localStorage (browser-only), so discovery has to be
 * client-triggered rather than baked into a Server Component render; this route keeps the job-board
 * calls server-side, same reasoning as the intelligence route.
 *
 * The request body is untrusted client input, so it goes through the same field-by-field
 * `sanitizePreferences` the persistence layer uses for localStorage — malformed input falls back
 * to defaults rather than crashing the route.
 */
export async function POST(request: Request) {
  let preferences: SearchPreferences;
  try {
    const body = await request.json();
    preferences = sanitizePreferences(body?.preferences);
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  try {
    const result = await discoverOpportunities(preferences);
    // Provider error text stays in the server log; the client only needs to know which provider failed.
    return NextResponse.json({ ...result, failedProviders: result.failedProviders.map(({ provider }) => ({ provider, message: "unavailable" })) });
  } catch (error) {
    console.error("[discovery] search failed:", error);
    return NextResponse.json({ error: "Aora couldn't reach its job source just now." }, { status: 502 });
  }
}
