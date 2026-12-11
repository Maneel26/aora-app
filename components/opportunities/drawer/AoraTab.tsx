"use client";

import { RotateCcw } from "lucide-react";
import { AnalysisReading } from "./AnalysisReading";
import { reveal, useArrivalReveal } from "./useArrivalReveal";
import { IntelligenceState } from "./useOpportunityIntelligence";
import { RequirementsSection } from "./RequirementsSection";
import { SponsorshipNote } from "./SponsorshipNote";
import { TextButton } from "@/components/ui/Typography";

const UNAVAILABLE_COPY: Record<"not_relevant" | "uncertain", string> = {
  not_relevant: "This listing appears to describe a role Aora doesn't classify as digital product design, so no requirements or experience evidence were generated.",
  uncertain: "The available listing information doesn't give Aora enough to confidently analyse this role.",
};

interface AoraTabProps {
  state: IntelligenceState;
  onRetry: () => void;
  onViewDescription: () => void;
}

/**
 * Aora's interpretation only: a one-line factual summary, the numbered requirement annotations,
 * then sponsorship. No score, no chart — the annotation list is the analysis.
 */
export function AoraTab({ state, onRetry, onViewDescription }: AoraTabProps) {
  const arrived = useArrivalReveal(state);
  /** Base classes plus, only for a result that just arrived, its place in the reveal. */
  const rv = (step: number, base: string) => {
    const r = reveal(arrived, step);
    return { className: `${base} ${r.className}`.trim(), style: r.style };
  };

  if (state.status === "loading") {
    return <AnalysisReading rows={6} framed />;
  }

  if (state.status === "failed") {
    return (
      <div>
        <p className="text-body text-ink-secondary">Aora couldn&apos;t analyse this listing just now.</p>
        <TextButton onClick={onRetry} className="mt-2">
          <RotateCcw size={12} strokeWidth={1.75} /> Try again
        </TextButton>
      </div>
    );
  }

  const { payload } = state;

  if (payload.status === "unavailable") {
    return (
      <div className="flex flex-col gap-12">
        <div {...rv(0, "")}>
          <p className="text-body text-ink-secondary">{UNAVAILABLE_COPY[payload.reason]}</p>
          <TextButton onClick={onViewDescription} className="mt-2">
            Read the job description
          </TextButton>
        </div>
        <div {...rv(1, "")}>
          <SponsorshipNote sponsorship={payload.sponsorship} />
        </div>
      </div>
    );
  }

  const total = payload.requirements.length;
  const withEvidence = payload.requirements.filter((r) => r.evidence.length > 0).length;

  return (
    <div className="flex flex-col gap-8">
      <div>
        <div className="rounded-card bg-paper px-4 py-3.5 ring-1 ring-hairline">
          {total > 0 && (
            <>
              <p {...rv(0, "text-section font-semibold tracking-[-0.01em] text-ink tabular-nums")}>
                Evidence found for {withEvidence} of {total} stated requirement{total === 1 ? "" : "s"}
              </p>
              {total - withEvidence > 0 && (
                <p {...rv(1, "mt-0.5 text-meta text-ink-tertiary tabular-nums")}>
                  {total - withEvidence} {total - withEvidence === 1 ? "has" : "have"} no supporting evidence in the demo experience.
                </p>
              )}
            </>
          )}
          {payload.analysisCoverage === "partial" && <p {...rv(1, "mt-2 rounded-[6px] bg-warning-soft px-2.5 py-1.5 text-label text-warning")}>Based on a partial listing excerpt.</p>}
        </div>
        <RequirementsSection requirements={payload.requirements} revealFrom={arrived ? 2 : null} />
      </div>
      <div {...rv(2 + payload.requirements.length, "rounded-card bg-paper px-4 py-3.5 ring-1 ring-hairline")}>
        <SponsorshipNote sponsorship={payload.sponsorship} />
      </div>
    </div>
  );
}
