import { notFound } from "next/navigation";
import { devSurfacesEnabled } from "@/lib/dev-surfaces";
import { searchOpportunities } from "@/lib/jobs/job-service";
import { runOpenAiAnalysis as runOpportunityAnalysis, toOpportunityAnalysis } from "@/lib/analysis/providers/openai-analyzer";
import { initialProjects } from "@/lib/experience-data";
import { runExperienceAnalysis, toExperienceAnalysis } from "@/lib/experience-analysis/providers/openai-analyzer";
import { runMatch, toEvidenceMatchSet, estimateCostUsd } from "@/lib/evidence-matching/providers/openai-matcher";
import { DevMatchView } from "@/components/dev/DevMatchView";

export default async function EvidenceMatchDevPage() {
  // Development only — never runs (or makes paid AI calls) in a production build or deployment.
  if (!devSurfacesEnabled()) notFound();

  const { opportunities } = await searchOpportunities({
    keywords: ["Product Designer", "Senior Product Designer"],
    countries: ["gb"],
  });

  const ocho = opportunities.find((o) => o.company === "Ocho" && o.title.toLowerCase().includes("senior product designer"));
  const glb = initialProjects.find((p) => p.id === "glb-product-shots");

  if (!ocho || !glb) {
    return (
      <div className="p-8 text-sm text-ink-secondary">
        {!ocho && "Ocho listing isn't in the current Adzuna results. "}
        {!glb && "GLB Product Shots not found. "}
      </div>
    );
  }

  let outcome:
    | {
        ok: true;
        opportunityAnalysis: ReturnType<typeof toOpportunityAnalysis>;
        experienceAnalysis: ReturnType<typeof toExperienceAnalysis>;
        matchSet: ReturnType<typeof toEvidenceMatchSet>;
        usage: Awaited<ReturnType<typeof runMatch>>["usage"];
        latencyMs: number;
      }
    | { ok: false; message: string };

  try {
    const oppRaw = await runOpportunityAnalysis(ocho);
    const opportunityAnalysis = toOpportunityAnalysis(ocho, oppRaw.result);

    const expRaw = await runExperienceAnalysis(glb);
    const experienceAnalysis = toExperienceAnalysis(glb, expRaw.result);

    const { result, usage, latencyMs } = await runMatch(opportunityAnalysis, [experienceAnalysis]);
    const matchSet = toEvidenceMatchSet(opportunityAnalysis, [experienceAnalysis], result);

    outcome = { ok: true, opportunityAnalysis, experienceAnalysis, matchSet, usage, latencyMs };
  } catch (error) {
    outcome = { ok: false, message: error instanceof Error ? error.message : "Unknown error" };
  }

  if (!outcome.ok) {
    return <div className="p-8 text-sm text-evidence-limited">Matching failed: {outcome.message}</div>;
  }

  return (
    <DevMatchView
      opportunityAnalysis={outcome.opportunityAnalysis}
      experienceAnalyses={[outcome.experienceAnalysis]}
      experienceProjects={[glb]}
      matchSet={outcome.matchSet}
      usage={outcome.usage}
      latencyMs={outcome.latencyMs}
      costUsd={estimateCostUsd(outcome.usage)}
    />
  );
}
