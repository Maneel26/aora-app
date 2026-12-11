import { NextResponse } from "next/server";
import { devSurfacesEnabled } from "@/lib/dev-surfaces";
import { pdfToText } from "@/lib/experience-extraction/pdf";
import { ExtractionInputError, EXTRACTION_LIMITS } from "@/lib/experience-extraction/limits";
import { extractExperience } from "@/lib/experience-extraction/providers/openai-extractor";
import { toProposals } from "@/lib/experience-extraction/validate";
import { ExtractionResponse } from "@/lib/experience-extraction/types";
import { readOwnerProfile } from "@/lib/experience/profile-file";

export const maxDuration = 120;

/**
 * Local owner tooling only (404 outside `npm run dev`, never on Vercel — proxy.ts and this check). PDF → text in memory → one
 * fixed-prompt extraction → provenance-checked proposals for review. The file and its text are
 * never stored; only what Emmanuel approves later is written to the profile.
 */
export async function POST(request: Request) {
  if (!devSurfacesEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });

  let file: File | null = null;
  try {
    const form = await request.formData();
    const value = form.get("file");
    file = value instanceof File ? value : null;
  } catch {
    return NextResponse.json({ error: "Upload a PDF." }, { status: 400 });
  }
  if (!file) return NextResponse.json({ error: "Upload a PDF." }, { status: 400 });
  if (file.size > EXTRACTION_LIMITS.pdfBytes) return NextResponse.json({ error: "PDFs must be 5 MB or smaller." }, { status: 413 });
  if (file.type && file.type !== "application/pdf") return NextResponse.json({ error: "Only PDF CVs are supported." }, { status: 400 });

  try {
    const text = await pdfToText(new Uint8Array(await file.arrayBuffer()));
    const [result, profile] = await Promise.all([extractExperience("cv", text), readOwnerProfile()]);
    const headline = [result.candidate.name, result.candidate.headline].filter(Boolean).join(" — ");
    const response: ExtractionResponse = {
      sourceType: "cv",
      sourceRef: file.name.slice(0, 200),
      sourceTitle: headline || null,
      proposals: toProposals(result, text, profile.projects),
    };
    return NextResponse.json(response);
  } catch (error) {
    if (error instanceof ExtractionInputError) return NextResponse.json({ error: error.message }, { status: 400 });
    console.error("[experience] CV extraction failed:", error);
    return NextResponse.json({ error: "Aora couldn't read this CV just now." }, { status: 502 });
  }
}
