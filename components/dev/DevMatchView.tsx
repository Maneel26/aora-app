import { OpportunityAnalysis } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { EvidenceMatchSet, MatchRelationship } from "@/lib/evidence-matching/types";
import { EvidenceProject } from "@/lib/experience-types";

const RELATIONSHIP_LABEL: Record<MatchRelationship, string> = {
  direct: "Direct",
  related: "Related",
  limited: "Limited",
  none: "None",
};

const RELATIONSHIP_COLOR: Record<MatchRelationship, string> = {
  direct: "text-evidence-strong",
  related: "text-accent",
  limited: "text-evidence-some",
  none: "text-ink-tertiary",
};

interface DevMatchViewProps {
  opportunityAnalysis: OpportunityAnalysis;
  experienceAnalyses: ExperienceAnalysis[];
  experienceProjects: EvidenceProject[];
  matchSet: EvidenceMatchSet;
  usage: { inputTokens: number | null; outputTokens: number | null };
  latencyMs: number;
  costUsd: number | null;
}

export function DevMatchView({ opportunityAnalysis, experienceAnalyses, experienceProjects, matchSet, usage, latencyMs, costUsd }: DevMatchViewProps) {
  const capabilitiesById = new Map(experienceAnalyses.flatMap((ea) => ea.capabilities.map((c) => [c.id, c] as const)));
  const requirementsById = new Map(opportunityAnalysis.requirements.map((r) => [r.id, r] as const));

  function resolveEvidenceText(projectId: string, type: "evidence" | "outcome", id: string): string {
    const project = experienceProjects.find((p) => p.id === projectId);
    const list = type === "evidence" ? project?.evidence : project?.outcomes;
    return list?.find((s) => s.id === id)?.text ?? `(unresolved ${type}: ${id})`;
  }

  const counts: Record<MatchRelationship, number> = { direct: 0, related: 0, limited: 0, none: 0 };
  for (const m of matchSet.matches) counts[m.relationship] += 1;

  const v = matchSet.validation;
  const totalInvalid =
    v.invalidRequirementIds.length + v.invalidCapabilityIds.length + v.invalidSupportingEvidence.length + v.unsupportedSupportingEvidence.length + v.noneRelationshipViolations.length;

  return (
    <div className="max-w-3xl">
      <p className="inline-block text-[10px] font-medium uppercase tracking-wide text-paper bg-ink px-2 py-1 rounded-control mb-4">
        Dev / test — Stage 6A evidence matching proof
      </p>

      <h1 className="font-display text-[1.75rem] leading-tight text-ink">Evidence match: Ocho ↔ GLB Product Shots</h1>
      <p className="text-sm text-ink-secondary mt-1.5">
        Coverage note: matched against <strong>{experienceAnalyses.map((ea) => ea.projectId).join(", ")}</strong> only —
        not the candidate&apos;s full evidence library.
      </p>

      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
        <div className="border border-border rounded-control p-3">
          <p className="text-ink-tertiary uppercase tracking-wide text-[10px]">Relationships</p>
          <p className="text-ink mt-1">
            {counts.direct} direct · {counts.related} related · {counts.limited} limited · {counts.none} none
          </p>
        </div>
        <div className="border border-border rounded-control p-3">
          <p className="text-ink-tertiary uppercase tracking-wide text-[10px]">Invalid provenance</p>
          <p className="text-ink mt-1">{totalInvalid}</p>
        </div>
        <div className="border border-border rounded-control p-3">
          <p className="text-ink-tertiary uppercase tracking-wide text-[10px]">Tokens (in / out)</p>
          <p className="text-ink mt-1">{usage.inputTokens ?? "—"} / {usage.outputTokens ?? "—"}</p>
        </div>
        <div className="border border-border rounded-control p-3">
          <p className="text-ink-tertiary uppercase tracking-wide text-[10px]">Cost / Latency</p>
          <p className="text-ink mt-1">{costUsd != null ? `$${costUsd.toFixed(5)}` : "—"} · {latencyMs}ms</p>
        </div>
      </div>

      <div className="mt-8 flex flex-col gap-5">
        {matchSet.matches.map((match, i) => {
          const requirement = requirementsById.get(match.requirementId);
          return (
            <div key={i} className="border border-border rounded-control p-4">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-medium uppercase tracking-wide text-ink-tertiary">
                  {requirement?.category.replace(/_/g, " ") ?? match.requirementId}
                </p>
                <p className={`text-xs font-medium ${RELATIONSHIP_COLOR[match.relationship]}`}>{RELATIONSHIP_LABEL[match.relationship]}</p>
              </div>
              <p className="text-sm text-ink mt-2">{requirement?.summary ?? "(requirement not found)"}</p>

              <p className="text-[13px] text-ink-secondary leading-relaxed mt-2">{match.explanation}</p>

              {match.capabilityIds.length > 0 && (
                <div className="mt-3 pt-3 border-t border-border">
                  <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Cited capabilities</p>
                  <ul className="mt-1 flex flex-col gap-1">
                    {match.capabilityIds.map((id) => (
                      <li key={id} className="text-[13px] text-ink-secondary">{capabilitiesById.get(id)?.label ?? `(unresolved: ${id})`}</li>
                    ))}
                  </ul>
                </div>
              )}

              {match.supportingEvidence.length > 0 && (
                <div className="mt-2">
                  <p className="text-[10px] uppercase tracking-wide text-ink-tertiary">Cited evidence</p>
                  <ul className="mt-1 flex flex-col gap-1">
                    {match.supportingEvidence.map((ref, j) => (
                      <li key={j} className="text-[13px] text-ink-tertiary italic">
                        &ldquo;{resolveEvidenceText(ref.projectId, ref.type, ref.id)}&rdquo;
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-8 pt-6 border-t border-border pb-12">
        <p className="text-[11px] font-medium uppercase tracking-wide text-ink-tertiary">Raw EvidenceMatchSet JSON</p>
        <pre className="mt-2 text-[11px] text-ink-secondary bg-paper border border-border rounded-control p-4 overflow-x-auto whitespace-pre-wrap">
          {JSON.stringify(matchSet, null, 2)}
        </pre>
      </div>
    </div>
  );
}
