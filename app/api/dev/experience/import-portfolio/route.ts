import { NextResponse } from "next/server";
import { devSurfacesEnabled } from "@/lib/dev-surfaces";
import { checkPortfolioUrl, fetchPortfolioPage, portfolioHtmlToText } from "@/lib/experience-extraction/portfolio";
import { ExtractionInputError, EXTRACTION_LIMITS } from "@/lib/experience-extraction/limits";
import { extractExperience } from "@/lib/experience-extraction/providers/openai-extractor";
import { toProposals } from "@/lib/experience-extraction/validate";
import { ExtractionResponse } from "@/lib/experience-extraction/types";
import { readOwnerProfile } from "@/lib/experience/profile-file";

export const maxDuration = 120;

/**
 * Local owner tooling only (404 outside `npm run dev`, never on Vercel). Imports ONE page of Emmanuel's portfolio: the URL must be on
 * the fixed allowlist (lib/experience-extraction/portfolio.ts); anything else is refused before any
 * request is made. The fetched HTML is reduced to text in memory and never stored.
 */
export async function POST(request: Request) {
  if (!devSurfacesEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });

  let url = "";
  try {
    const raw = await request.text();
    if (raw.length > 2_000) return NextResponse.json({ error: "This request is too large." }, { status: 413 });
    url = (JSON.parse(raw) as { url?: unknown }).url as string;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (typeof url !== "string" || !checkPortfolioUrl(url).ok) {
    return NextResponse.json({ error: "Aora can only import pages from edokpa.com (https)." }, { status: 400 });
  }

  try {
    const page = await fetchPortfolioPage(url);
    const { title, text } = portfolioHtmlToText(page.html);
    if (text.length < EXTRACTION_LIMITS.minTextChars) throw new ExtractionInputError("Aora couldn't find readable text on that page.");
    if (text.length > EXTRACTION_LIMITS.textChars) throw new ExtractionInputError("That page has more text than Aora can process at once.");
    const [result, profile] = await Promise.all([extractExperience("portfolio", text), readOwnerProfile()]);
    const response: ExtractionResponse = { sourceType: "portfolio", sourceRef: page.url, sourceTitle: title, proposals: toProposals(result, text, profile.projects) };
    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof ExtractionInputError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("[experience] portfolio import failed:", error);
    return NextResponse.json({ error: "Aora couldn't import that page just now." }, { status: 502 });
  }
}
