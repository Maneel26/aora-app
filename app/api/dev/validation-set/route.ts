import { NextResponse } from "next/server";
import { searchOpportunities } from "@/lib/jobs/job-service";
import { runOpenAiAnalysis, toOpportunityAnalysis, estimateCostUsd } from "@/lib/analysis/providers/openai-analyzer";

const VALIDATION_SET_IDS = [
  "adzuna:5858291634", // Ocho — Senior Product Designer (baseline)
  "adzuna:5848187594", // SumUp — Senior Product Designer
  "adzuna:5838385301", // Wise — Staff Product Designer
  "adzuna:5880234849", // Ernest Gordon Recruitment — Product Design Engineer (Manufacturing)
  "adzuna:5883460951", // Ribbons and Reeves — Product Design Technology Teacher
  "adzuna:5863587105", // Ntt Data — Lead Product Designer – AI
  "adzuna:5699153711", // Bask Health — Senior Product Designer (actually UX Engineer/Designer)
  "adzuna:5862861963", // Acorn by Synergie — Senior Product Designer - Retail Designer
];

export async function GET() {
  const { opportunities } = await searchOpportunities({
    keywords: ["Product Designer", "Senior Product Designer"],
    countries: ["gb"],
  });

  const targets = VALIDATION_SET_IDS.map((id) => opportunities.find((o) => o.id === id)).filter((o) => o != null);

  const results = await Promise.all(
    targets.map(async (opportunity) => {
      try {
        const { result, usage, latencyMs } = await runOpenAiAnalysis(opportunity);
        return {
          opportunity: { id: opportunity.id, title: opportunity.title, company: opportunity.company, description: opportunity.description },
          analysis: toOpportunityAnalysis(opportunity, result),
          usage,
          latencyMs,
          costUsd: estimateCostUsd(usage),
        };
      } catch (error) {
        return {
          opportunity: { id: opportunity.id, title: opportunity.title, company: opportunity.company, description: opportunity.description },
          error: error instanceof Error ? error.message : "Unknown error",
        };
      }
    })
  );

  return NextResponse.json({
    requestedCount: VALIDATION_SET_IDS.length,
    foundCount: targets.length,
    results,
  });
}
