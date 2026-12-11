import { ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { RequirementEvidencePayload } from "@/lib/opportunity-intelligence/types";
import { IntelligenceState } from "./useOpportunityIntelligence";
import { RoleContextSection } from "./RoleContextSection";
import { SPONSORSHIP_COPY } from "./SponsorshipNote";
import { TierLabel } from "./TierLabel";
import { DefinitionRow } from "./DefinitionRow";
import { AnalysisReading } from "./AnalysisReading";
import { reveal, useArrivalReveal } from "./useArrivalReveal";

const UNAVAILABLE_SUMMARY: Record<"not_relevant" | "uncertain", string> = {
  not_relevant: "Aora doesn't classify this listing as a digital product design role, so it didn't extract requirements or match evidence.",
  uncertain: "The available listing information doesn't give Aora enough to confidently analyse this role.",
};

const KEY_REQUIREMENTS = 4;

interface OverviewTabProps {
  intelligenceState: IntelligenceState;
  onViewAora: () => void;
  onRetry: () => void;
}

/** The one container in the Overview: a soft surface, no header rule. */
function AnalysisSurface({ action, children }: { action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-card bg-paper px-4 pb-2 pt-3.5 ring-1 ring-hairline">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-label font-semibold text-ink-secondary">Aora analysis</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function projectsCited(requirements: RequirementEvidencePayload[]): string[] {
  const names: string[] = [];
  for (const r of requirements) for (const e of r.evidence) if (!names.includes(e.projectName)) names.push(e.projectName);
  return names;
}

/**
 * A concise, structured read of the role — never a long document. Aora's analysis as one surface
 * (literal counts, the projects evidence was drawn from, the first few requirements with the
 * matcher's own word for each), then sponsorship and role context as compact definition rows. The
 * full requirement → evidence mapping lives in the Aora tab.
 */
export function OverviewTab({ intelligenceState, onViewAora, onRetry }: OverviewTabProps) {
  const arrived = useArrivalReveal(intelligenceState);
  /** Base classes plus, only for a result that just arrived, its place in the reveal. */
  const rv = (step: number, base: string) => {
    const r = reveal(arrived, step);
    return { className: `${base} ${r.className}`.trim(), style: r.style };
  };

  if (intelligenceState.status === "loading") {
    return (
      <AnalysisSurface>
        <AnalysisReading rows={4} />
      </AnalysisSurface>
    );
  }

  if (intelligenceState.status === "failed") {
    return (
      <AnalysisSurface>
        <div className="mb-2 mt-2">
          <p className="text-meta text-ink-secondary">Aora couldn&apos;t analyse this listing just now.</p>
          <button onClick={onRetry} className="mt-1.5 inline-flex items-center gap-1 text-meta font-medium text-accent-strong hover:underline underline-offset-4 cursor-pointer">
            <RotateCcw size={12} strokeWidth={1.75} /> Try again
          </button>
        </div>
      </AnalysisSurface>
    );
  }

  const payload = intelligenceState.payload;
  const sponsorship = (
    <DefinitionRow label="Sponsorship">
      {SPONSORSHIP_COPY[payload.sponsorship.status]}
      {payload.sponsorship.evidence && <span className="mt-0.5 block text-meta text-ink-tertiary">&ldquo;{payload.sponsorship.evidence}&rdquo;</span>}
    </DefinitionRow>
  );

  if (payload.status === "unavailable") {
    return (
      <div className="flex flex-col gap-6">
        <AnalysisSurface>
          <p {...rv(0, "mb-2 mt-2 text-meta text-ink-secondary")}>{UNAVAILABLE_SUMMARY[payload.reason]}</p>
        </AnalysisSurface>
        <dl {...rv(1, "flex flex-col")}>{sponsorship}</dl>
      </div>
    );
  }

  const total = payload.requirements.length;
  const withEvidence = payload.requirements.filter((r) => r.evidence.length > 0).length;
  const projects = projectsCited(payload.requirements);
  const key = payload.requirements.slice(0, KEY_REQUIREMENTS);

  return (
    <div className="flex flex-col gap-6">
      <AnalysisSurface>
        {total === 0 ? (
          <p {...rv(0, "mb-2 mt-2 text-meta text-ink-secondary")}>The listing didn&apos;t contain enough detail for Aora to extract specific requirements.</p>
        ) : (
          <>
            {/* The headline: one sentence, read at a glance. */}
            <p {...rv(0, "mt-1.5 text-section font-semibold tracking-[-0.01em] text-ink tabular-nums")}>
              Evidence found for {withEvidence} of {total} stated requirement{total === 1 ? "" : "s"}
            </p>
            {total - withEvidence > 0 && (
              <p {...rv(1, "mt-0.5 text-meta text-ink-tertiary tabular-nums")}>
                {total - withEvidence} {total - withEvidence === 1 ? "has" : "have"} no supporting evidence in the demo experience.
              </p>
            )}
            {projects.length > 0 && (
              <p {...rv(1, "mt-3 text-meta text-ink-secondary")}>
                <span className="text-ink-tertiary">Evidence from </span>
                <span className="font-medium text-ink">{projects.join(", ")}</span>
              </p>
            )}
            {payload.analysisCoverage === "partial" && (
              <p {...rv(1, "mt-3 rounded-[6px] bg-warning-soft px-2.5 py-1.5 text-label text-warning")}>Based on a partial listing excerpt.</p>
            )}

            <ul className="mt-3 flex flex-col">
              {key.map((r, i) => (
                <li key={r.id} {...rv(2 + i, "flex items-start gap-3 border-t border-hairline py-2.5")}>
                  <span className="w-5 shrink-0 pt-px text-label tabular-nums text-ink-tertiary">{String(i + 1).padStart(2, "0")}</span>
                  <p className="min-w-0 flex-1 text-meta text-ink">{r.summary}</p>
                  <TierLabel relationship={r.relationship} />
                </li>
              ))}
            </ul>
            {total > KEY_REQUIREMENTS && (
              <button onClick={onViewAora} {...rv(2 + key.length, "mb-1 mt-0.5 text-label font-medium text-accent-strong motion-interactive hover:text-accent cursor-pointer")}>
                +{total - KEY_REQUIREMENTS} more requirements in the full analysis
              </button>
            )}
          </>
        )}
        {total === 0 && payload.analysisCoverage === "partial" && (
          <p className="mb-2 rounded-[6px] bg-warning-soft px-2.5 py-1.5 text-label text-warning">Based on a partial listing excerpt.</p>
        )}
      </AnalysisSurface>

      <dl {...rv(3 + key.length, "flex flex-col")}>
        {sponsorship}
        {payload.roleContext.length > 0 && <RoleContextSection items={payload.roleContext} />}
      </dl>
    </div>
  );
}
