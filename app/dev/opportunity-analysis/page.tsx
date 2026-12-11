import { notFound } from "next/navigation";
import { devSurfacesEnabled } from "@/lib/dev-surfaces";
import { searchOpportunities } from "@/lib/jobs/job-service";
import { runOpenAiAnalysis, toOpportunityAnalysis } from "@/lib/analysis/providers/openai-analyzer";
import { DevAnalysisView } from "@/components/dev/DevAnalysisView";

export default async function OpportunityAnalysisDevPage() {
  // Development only — never runs (or makes paid AI calls) in a production build or deployment.
  if (!devSurfacesEnabled()) notFound();

  const { opportunities, failedProviders } = await searchOpportunities({
    keywords: ["Product Designer", "Senior Product Designer"],
    countries: ["gb"],
  });

  if (opportunities.length === 0) {
    return (
      <div className="p-8 text-sm text-ink-secondary">
        No opportunities came back from the job source
        {failedProviders.length > 0 ? ` (${failedProviders.map((f) => f.provider).join(", ")} failed)` : ""}. Try
        reloading the Opportunities page first.
      </div>
    );
  }

  const target = opportunities.find((o) => o.company === "Ocho" && o.title.toLowerCase().includes("senior product designer"));

  if (!target) {
    return (
      <div className="p-8 text-sm text-ink-secondary">
        The Ocho — Senior Product Designer listing isn&apos;t in the current Adzuna results (34 fetched). It may have
        rotated out. Available companies: {opportunities.map((o) => o.company).filter(Boolean).join(", ")}
      </div>
    );
  }

  let outcome: { ok: true; analysis: ReturnType<typeof toOpportunityAnalysis>; usage: Awaited<ReturnType<typeof runOpenAiAnalysis>>["usage"]; latencyMs: number } | { ok: false; message: string };

  try {
    const { result, usage, latencyMs } = await runOpenAiAnalysis(target);
    outcome = { ok: true, analysis: toOpportunityAnalysis(target, result), usage, latencyMs };
  } catch (error) {
    outcome = { ok: false, message: error instanceof Error ? error.message : "Unknown error" };
  }

  if (!outcome.ok) {
    return <div className="p-8 text-sm text-evidence-limited">Analysis failed: {outcome.message}</div>;
  }

  return (
    <DevAnalysisView opportunity={target} analysis={outcome.analysis} usage={outcome.usage} latencyMs={outcome.latencyMs} />
  );
}
