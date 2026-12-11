"use client";

import { useEffect, useState } from "react";
import { RequirementEvidencePayload } from "@/lib/opportunity-intelligence/types";
import { RequirementThread } from "@/components/opportunities/drawer/RequirementThread";

type Filter = "all" | "with" | "without";

/** Optional narrowing to one story's requirements ("Matched to Ledger+"), from the Interview tab. */
export interface EvidenceScope {
  label: string;
  ids: string[];
}

export function evidenceSummary(requirements: RequirementEvidencePayload[]): { total: number; withEvidence: number } {
  return { total: requirements.length, withEvidence: requirements.filter((r) => r.evidence.length > 0).length };
}

/**
 * The full requirement → evidence mapping for this role (Stage 36 drawer): every stated requirement
 * in listing order, with the matcher's own tier (Direct evidence / Related experience / Limited
 * evidence / No evidence found) and the cited evidence and outcomes. No score, no percentage.
 */
export function RequirementEvidenceHeader({
  requirements,
  filter,
  onFilter,
  scope,
  onClearScope,
}: {
  requirements: RequirementEvidencePayload[];
  filter: Filter;
  onFilter: (f: Filter) => void;
  scope?: EvidenceScope | null;
  onClearScope?: () => void;
}) {
  if (scope) {
    return (
      <p className="text-body text-ink">
        {scope.ids.length} requirement{scope.ids.length === 1 ? "" : "s"} the {scope.label} story was matched to.{" "}
        <button onClick={onClearScope} className="text-meta font-medium text-accent-strong hover:text-accent cursor-pointer">
          Show all {requirements.length}
        </button>
      </p>
    );
  }
  const { total, withEvidence } = evidenceSummary(requirements);
  const options: { id: Filter; label: string; count: number }[] = [
    { id: "all", label: "All", count: total },
    { id: "with", label: "With evidence", count: withEvidence },
    { id: "without", label: "No evidence yet", count: total - withEvidence },
  ];
  return (
    <div>
      <p className="text-body text-ink tabular-nums">
        Evidence found for {withEvidence} of {total} stated requirement{total === 1 ? "" : "s"}.
      </p>
      <div role="group" aria-label="Show requirements" className="mt-3 flex flex-wrap items-center gap-1">
        {options.map((o) => (
          <button
            key={o.id}
            onClick={() => onFilter(o.id)}
            aria-pressed={filter === o.id}
            className={`h-7 rounded-[6px] px-2.5 text-label font-medium motion-interactive cursor-pointer ${
              filter === o.id ? "bg-accent-soft text-accent-strong" : "text-ink-secondary hover:bg-paper-hover hover:text-ink"
            }`}
          >
            {o.label} <span className="tabular-nums opacity-70">{o.count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function RequirementEvidenceList({ requirements, filter, focusId, scope }: { requirements: RequirementEvidencePayload[]; filter: Filter; focusId?: string | null; scope?: EvidenceScope | null }) {
  // Opened from a specific requirement: bring it into view once the drawer has rendered.
  useEffect(() => {
    if (!focusId) return;
    const t = setTimeout(() => document.getElementById(`req-${focusId}`)?.scrollIntoView({ block: "start" }), 60);
    return () => clearTimeout(t);
  }, [focusId]);
  const indexed = requirements.map((r, i) => ({ r, i }));
  const shown = scope
    ? indexed.filter(({ r }) => scope.ids.includes(r.id))
    : indexed.filter(({ r }) => (filter === "all" ? true : filter === "with" ? r.evidence.length > 0 : r.evidence.length === 0));
  return (
    <div>
      {shown.length === 0 ? (
        <p className="py-6 text-body text-ink-secondary">No requirements in this view.</p>
      ) : (
        <div className="divide-y divide-hairline">
          {shown.map(({ r, i }) => (
            <div key={r.id} id={`req-${r.id}`} className={`scroll-mt-2 ${focusId === r.id ? "-mx-3 rounded-card bg-accent-subtle px-3" : ""}`}>
              <RequirementThread requirement={r} index={i} neutralTier />
            </div>
          ))}
        </div>
      )}
      <p className="mt-2 border-t border-border pt-4 text-meta text-ink-tertiary">
        &ldquo;No evidence found&rdquo; only means Aora found no support in the demo experience — not that the skill is missing.
      </p>
    </div>
  );
}

export function useEvidenceFilter() {
  return useState<Filter>("all");
}
