"use client";

import { ExternalLink } from "lucide-react";
import { sourceLabel } from "@/lib/format";
import { ApplicationStatus, OpportunityRecord } from "@/lib/applications/types";
import { StageTag } from "@/components/applications/workspace/StageTag";

/** Interested / Applied — the persisted application status, as the same tag the Applications table uses. */
export function StatusTag({ status }: { status: ApplicationStatus }) {
  if (status === "none") return null;
  return <StageTag stage={status === "applied" ? "applied" : "interested"} />;
}

/**
 * A saved role that a successful provider check found no longer published (Saved view only).
 * Read-only: the record and its history are kept; the original listing link stays for reference.
 * Same editorial row shape as the catalogue, in quieter ink.
 */
export function UnlistedRecordRow({ record }: { record: OpportunityRecord }) {
  const o = record.opportunity;
  return (
    <div className="flex items-center gap-3 border-t border-hairline-strong py-4">
      <div className="min-w-0 flex-1">
        <p className="truncate text-caption font-semibold uppercase tracking-[0.08em] text-ink-tertiary">
          {o.company ?? "Company not stated"} <span className="font-medium normal-case tracking-normal">· {sourceLabel(o.source)}</span>
        </p>
        <div className="mt-1 flex min-w-0 items-center gap-2">
          <h3 className="truncate text-item text-ink-secondary">{o.title}</h3>
          <StatusTag status={record.status} />
          <span className="inline-flex h-5 shrink-0 items-center rounded-[5px] bg-paper-selected px-1.5 text-label font-medium text-ink-secondary">No longer listed</span>
        </div>
      </div>
      {o.originalUrl && (
        <a href={o.originalUrl} target="_blank" rel="noopener noreferrer" className="group inline-flex h-7 shrink-0 items-center gap-1 rounded-[6px] px-2 text-label text-ink-tertiary motion-interactive hover:bg-paper-selected hover:text-ink">
          Original listing <ExternalLink size={12} strokeWidth={1.75} className="motion-nudge-out" />
        </a>
      )}
    </div>
  );
}
