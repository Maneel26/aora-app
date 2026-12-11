import { Opportunity } from "@/lib/types";
import { OpportunityAnalysis, RequirementImportance } from "@/lib/analysis/types";
import { estimateCostUsd } from "@/lib/analysis/providers/openai-analyzer";

const IMPORTANCE_LABEL: Record<RequirementImportance, string> = {
  required: "Required",
  preferred: "Preferred",
  unclear: "Unclear",
};

const IMPORTANCE_COLOR: Record<RequirementImportance, string> = {
  required: "text-evidence-strong",
  preferred: "text-evidence-some",
  unclear: "text-ink-tertiary",
};

interface DevAnalysisViewProps {
  opportunity: Opportunity;
  analysis: OpportunityAnalysis;
  usage: { inputTokens: number | null; outputTokens: number | null };
  latencyMs: number;
}

export function DevAnalysisView({ opportunity, analysis, usage, latencyMs }: DevAnalysisViewProps) {
  const cost = estimateCostUsd(usage);

  return (
    <div className="max-w-3xl">
      <p className="inline-block text-[10px] font-medium uppercase tracking-wide text-paper bg-ink px-2 py-1 rounded-control mb-4">
        Dev / test — not the production drawer
      </p>

      <h1 className="font-display text-[1.75rem] leading-tight text-ink">What Aora understands about this role</h1>
      <p className="text-sm text-ink-secondary mt-1.5">
        {opportunity.title} · {opportunity.company} · {opportunity.location}
      </p>

      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="border border-border rounded-control p-3">
          <p className="text-ink-tertiary uppercase tracking-wide text-[10px]">Model</p>
          <p className="text-ink mt-1">{analysis.modelUsed}</p>
        </div>
        <div className="border border-border rounded-control p-3">
          <p className="text-ink-tertiary uppercase tracking-wide text-[10px]">Coverage</p>
          <p className="text-ink mt-1 capitalize">{analysis.analysisCoverage}</p>
        </div>
        <div className="border border-border rounded-control p-3">
          <p className="text-ink-tertiary uppercase tracking-wide text-[10px]">Tokens (in / out)</p>
          <p className="text-ink mt-1">{usage.inputTokens ?? "—"} / {usage.outputTokens ?? "—"}</p>
        </div>
        <div className="border border-border rounded-control p-3">
          <p className="text-ink-tertiary uppercase tracking-wide text-[10px]">Cost / Latency</p>
          <p className="text-ink mt-1">
            {cost != null ? `$${cost.toFixed(5)}` : "—"} · {latencyMs}ms
          </p>
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-border">
        <p className="text-[11px] font-medium uppercase tracking-wide text-accent">Role classification</p>
        <p className="text-lg font-medium text-ink mt-1 capitalize">{analysis.roleClassification.value.replace(/_/g, " ")}</p>
        <ul className="mt-2 flex flex-col gap-1.5">
          {analysis.roleClassification.evidence.map((e, i) => (
            <li key={i} className="text-[13px] text-ink-secondary leading-relaxed pl-3 relative before:content-['·'] before:absolute before:left-0 before:text-ink-tertiary">
              {e.text} <span className="text-ink-tertiary">({e.source === "metadata" ? "metadata" : "listing text"})</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-8 pt-6 border-t border-border">
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-tertiary">
          Role context ({analysis.roleContext.length}) — not candidate requirements
        </p>
        <div className="mt-3 flex flex-col gap-3">
          {analysis.roleContext.map((c, i) => (
            <div key={i}>
              <p className="text-xs font-medium uppercase tracking-wide text-ink-tertiary">{c.aspect.replace(/_/g, " ")}</p>
              <p className="text-sm text-ink mt-1">{c.summary}</p>
              <div className="flex flex-col gap-1 mt-1">
                {c.sourceExcerpts.map((excerpt, j) => (
                  <p key={j} className="text-[13px] text-ink-tertiary italic">&ldquo;{excerpt}&rdquo;</p>
                ))}
              </div>
            </div>
          ))}
          {analysis.roleContext.length === 0 && <p className="text-sm text-ink-tertiary italic">No role context captured.</p>}
        </div>
      </div>

      <div className="mt-8 pt-6 border-t border-border">
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-tertiary">
          Extracted requirements ({analysis.requirements.length})
        </p>
        <div className="mt-3 flex flex-col gap-4">
          {analysis.requirements.map((r, i) => (
            <div key={i} className="border border-border rounded-control p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-tertiary">{r.category.replace(/_/g, " ")}</p>
                <p className={`text-xs font-medium ${IMPORTANCE_COLOR[r.importance]}`}>{IMPORTANCE_LABEL[r.importance]}</p>
              </div>
              <p className="text-sm text-ink mt-2">{r.summary}</p>
              <div className="flex flex-col gap-1 mt-2">
                {r.sourceExcerpts.map((excerpt, j) => (
                  <p key={j} className="text-[13px] text-ink-tertiary italic">&ldquo;{excerpt}&rdquo;</p>
                ))}
              </div>
            </div>
          ))}
          {analysis.requirements.length === 0 && (
            <p className="text-sm text-ink-tertiary italic">No requirements extracted.</p>
          )}
        </div>
      </div>

      {analysis.invalidSourceExcerpts.length > 0 && (
        <div className="mt-8 pt-6 border-t border-border">
          <p className="text-[11px] font-medium uppercase tracking-wide text-evidence-limited">
            Invalid source excerpts ({analysis.invalidSourceExcerpts.length}) — not verbatim substrings of the source text
          </p>
          <div className="flex flex-col gap-1 mt-2">
            {analysis.invalidSourceExcerpts.map((excerpt, i) => (
              <p key={i} className="text-[13px] text-evidence-limited italic">&ldquo;{excerpt}&rdquo;</p>
            ))}
          </div>
        </div>
      )}

      <div className="mt-8 pt-6 border-t border-border">
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-tertiary">Sponsorship mention</p>
        <p className="text-sm text-ink mt-2 capitalize">{analysis.sponsorshipMention.status.replace(/_/g, " ")}</p>
        {analysis.sponsorshipMention.evidence && (
          <p className="text-[13px] text-ink-tertiary italic mt-1">&ldquo;{analysis.sponsorshipMention.evidence}&rdquo;</p>
        )}
      </div>

      <div className="mt-8 pt-6 border-t border-border">
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-tertiary">Source description (as sent to the model)</p>
        <p className="text-[13px] text-ink-secondary leading-relaxed mt-2 whitespace-pre-wrap">{opportunity.description}</p>
      </div>

      <div className="mt-8 pt-6 border-t border-border pb-12">
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-tertiary">Raw OpportunityAnalysis JSON</p>
        <pre className="mt-2 text-[11px] text-ink-secondary bg-paper border border-border rounded-control p-4 overflow-x-auto whitespace-pre-wrap">
          {JSON.stringify(analysis, null, 2)}
        </pre>
      </div>
    </div>
  );
}
