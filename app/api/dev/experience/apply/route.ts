import { NextResponse } from "next/server";
import { devSurfacesEnabled } from "@/lib/dev-surfaces";
import { applyEdits, applyReview } from "@/lib/experience/apply-review";
import { parseApplyRequest } from "@/lib/experience/apply-request";
import { readOwnerAnalyses, readOwnerProfile, writeOwnerFiles } from "@/lib/experience/profile-file";
import { regenerateStaleAnalyses } from "@/lib/experience/regenerate";
import { combineProfile } from "@/lib/experience/profile";
import { OwnerProfile, PortfolioSource } from "@/lib/experience/types";

export const maxDuration = 120;

/**
 * Local owner tooling only (404 outside `npm run dev`, never on Vercel). Applies what the owner
 * explicitly approved or edited to lib/experience/owner-profile.json: reviewed CV/portfolio
 * statements are additive; manual edits/removals happen only as requested. Then regenerates every
 * stale analysis with the unchanged Experience Analyzer and writes both owner files. All-or-nothing:
 * if an analysis fails, nothing is written.
 */
export async function POST(request: Request) {
  if (!devSurfacesEnabled()) return NextResponse.json({ error: "Not found." }, { status: 404 });

  const parsed = parseApplyRequest(await request.text());
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: parsed.status });
  const { decisions, edits, cv, portfolio } = parsed.value;
  const now = new Date().toISOString();

  try {
    const [current, currentAnalyses] = await Promise.all([readOwnerProfile(), readOwnerAnalyses()]);
    let projects;
    try {
      projects = applyEdits(applyReview(current, decisions, { now }).projects, edits, { now }).projects;
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : "Invalid changes." }, { status: 400 });
    }

    let portfolios: PortfolioSource[] = current.sources.portfolios;
    if (portfolio) {
      const existing = portfolios.find((p) => p.url === portfolio.url);
      const base: PortfolioSource = existing ?? { url: portfolio.url, addedAt: now, pages: [] };
      const updated: PortfolioSource = {
        ...base,
        ...(portfolio.label ? { label: portfolio.label } : {}),
        pages: portfolio.importedPage ? [...base.pages.filter((p) => p.url !== portfolio.importedPage!.url), { ...portfolio.importedPage, importedAt: now }] : base.pages,
      };
      portfolios = existing ? portfolios.map((p) => (p.url === portfolio.url ? updated : p)) : [...portfolios, updated];
    }

    const next: OwnerProfile = {
      version: 2,
      updatedAt: now,
      sources: { cv: cv ? { label: cv.label, version: cv.version.trim(), fileName: cv.fileName, updatedAt: now } : current.sources.cv, portfolios },
      projects,
    };
    const { analyses, regenerated } = await regenerateStaleAnalyses(next, currentAnalyses);
    await writeOwnerFiles(next, analyses);
    return NextResponse.json({ profile: combineProfile(next, analyses), regenerated });
  } catch (error) {
    console.error("[experience] apply failed:", error);
    return NextResponse.json({ error: "Aora couldn't save these changes — nothing was written." }, { status: 502 });
  }
}
