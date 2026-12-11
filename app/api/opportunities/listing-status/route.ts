import { NextResponse } from "next/server";
import { checkListings } from "@/lib/jobs/listing-status";

const MAX_IDS = 300;

/**
 * Revalidation endpoint (Stage 34): the client sends the ids of opportunities it knows about
 * (saved / interested / applied); each is checked against its company's current ATS feed. Uses the
 * same 15-minute per-board cache as discovery, so a refresh doesn't refetch every board twice.
 */
export async function POST(request: Request) {
  let ids: string[];
  try {
    const body = await request.json();
    ids = Array.isArray(body?.ids) ? body.ids.filter((v: unknown): v is string => typeof v === "string").slice(0, MAX_IDS) : [];
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  const checks = await checkListings(ids);
  return NextResponse.json({ checks, checkedAt: new Date().toISOString() });
}
