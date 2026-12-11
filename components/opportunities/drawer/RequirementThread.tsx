"use client";

import { useState } from "react";
import { EvidenceItemPayload, RequirementEvidencePayload } from "@/lib/opportunity-intelligence/types";
import { TextButton } from "@/components/ui/Typography";
import { TierLabel } from "./TierLabel";

const VISIBLE_COUNT = 3;

interface ProjectGroup {
  projectName: string;
  evidence: EvidenceItemPayload[];
  outcomes: EvidenceItemPayload[];
}

/** Groups cited items by project (order of first appearance), separating what you did from what it achieved. */
function groupByProject(items: EvidenceItemPayload[]): ProjectGroup[] {
  const groups: ProjectGroup[] = [];
  for (const item of items) {
    let group = groups.find((g) => g.projectName === item.projectName);
    if (!group) {
      group = { projectName: item.projectName, evidence: [], outcomes: [] };
      groups.push(group);
    }
    (item.type === "outcome" ? group.outcomes : group.evidence).push(item);
  }
  return groups;
}

/**
 * Aora's signature annotation: REQUIREMENT → EVIDENCE → OUTCOME.
 *
 * - The requirement reads as a statement quoted from the listing (hanging number in the margin).
 * - A thin neutral thread runs from it to a ring node per project — a cross-reference into your
 *   experience, the project named like a citation, its evidence lines beneath.
 * - Outcomes sit attached under that evidence as proof, marked "Outcome".
 *
 * No container per requirement, no score: the matcher's relationship is shown verbatim as a small
 * semantic label (TierLabel), and visibility is purely "does a valid evidence reference exist" (Stage 10A).
 */
export function RequirementThread({ requirement, index, neutralTier = false }: { requirement: RequirementEvidencePayload; index: number; neutralTier?: boolean }) {
  const [expanded, setExpanded] = useState(false);
  const relationship = requirement.relationship ?? "none";
  const { evidence } = requirement;
  const visible = expanded ? evidence : evidence.slice(0, VISIBLE_COUNT);
  const hiddenCount = evidence.length - visible.length;
  const groups = groupByProject(visible);

  return (
    <article className="grid grid-cols-[36px_minmax(0,1fr)] py-6">
      <span className="pt-[3px] text-label font-medium leading-5 tabular-nums text-ink-tertiary">
        {String(index + 1).padStart(2, "0")}
      </span>

      <div className="min-w-0">
        <p className="text-body font-medium leading-[22px] text-ink">{requirement.summary}</p>
        <TierLabel relationship={relationship} className="mt-1.5" neutral={neutralTier} />

        {evidence.length === 0 ? (
          <p className="mt-2 text-meta text-ink-tertiary">Aora hasn&apos;t found supporting evidence for this in the demo experience.</p>
        ) : (
          <div className="relative mt-3">
            {/* Stem from the requirement into the first node. */}
            <span aria-hidden="true" className="absolute left-[4px] -top-3 h-[18px] w-px bg-border-strong" />
            {groups.map((group, g) => (
              <div key={group.projectName} className={`relative pl-6 ${g > 0 ? "mt-4" : ""}`}>
                {/* Ring node; the thread runs on down this project's evidence and outcomes, and on to
                    the next project — one continuous line from requirement to proof. */}
                <span aria-hidden="true" className="absolute left-0 top-[5px] z-10 h-[9px] w-[9px] rounded-full border-[1.5px] border-accent bg-paper-raised" />
                <span aria-hidden="true" className={`absolute left-[4px] top-[14px] w-px bg-border-strong ${g < groups.length - 1 ? "-bottom-4" : "bottom-2"}`} />

                <p className="text-meta font-semibold leading-5 text-ink">{group.projectName}</p>

                {group.evidence.length > 0 && (
                  <ul className="mt-0.5 flex flex-col gap-1">
                    {group.evidence.map((item) => (
                      <li key={item.id} className="text-meta leading-5 text-ink-secondary">
                        {item.text}
                      </li>
                    ))}
                  </ul>
                )}

                {group.outcomes.map((item) => (
                  <div key={item.id} className="relative mt-2 rounded-[6px] bg-paper px-3 py-2">
                    {/* Connector from the thread: the outcome is attached proof, not a separate item. */}
                    <span aria-hidden="true" className="absolute -left-[21px] top-1/2 h-px w-5 bg-border-strong" />
                    <p className="text-caption font-semibold uppercase tracking-[0.06em] text-ink-tertiary">Outcome</p>
                    <p className="mt-0.5 text-meta font-medium leading-5 text-ink">{item.text}</p>
                  </div>
                ))}
              </div>
            ))}

            {(hiddenCount > 0 || (expanded && evidence.length > VISIBLE_COUNT)) && (
              <div className="mt-3 pl-6">
                {hiddenCount > 0 ? (
                  <TextButton onClick={() => setExpanded(true)} className="text-label font-medium text-accent-strong hover:text-accent">
                    +{hiddenCount} more from the demo experience
                  </TextButton>
                ) : (
                  <TextButton onClick={() => setExpanded(false)} className="text-label">
                    Show fewer
                  </TextButton>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  );
}
