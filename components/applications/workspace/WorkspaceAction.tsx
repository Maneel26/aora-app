"use client";

import { ExternalLink } from "lucide-react";
import { OpportunityRecord } from "@/lib/applications/types";
import { applicationDestinationLine, applicationStage } from "@/lib/applications/destination";
import { formatDayMonth } from "@/lib/format";
import { Button } from "@/components/ui/Button";

// Real links styled as buttons — the destination must be an anchor (new tab, never popup-blocked,
// middle-click works), not a button calling window.open. Black = the strongest primary action.
const PRIMARY_LINK =
  "group inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-control bg-primary px-3.5 text-sm font-medium text-on-primary shadow-control motion-interactive motion-press-strong hover:bg-primary-hover";
const SECONDARY_LINK =
  "group inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-control border border-border bg-paper-raised px-3.5 text-sm font-medium text-ink shadow-control motion-interactive motion-press hover:border-border-strong";
const QUIET_BUTTON = "text-meta text-ink-secondary underline-offset-4 motion-interactive hover:text-ink hover:underline cursor-pointer";

interface ActionProps {
  record: OpportunityRecord;
  /** "Not yet" hides the question for this visit only — nothing stored. Owned by the page. */
  deferred: boolean;
  onOpenApplication: () => void;
  onConfirmApplied: () => void;
  onUndoApplied: () => void;
}

/**
 * The workspace header's application action (Stage 36; behaviour unchanged since Stage 26):
 * "Continue to application" opens the real application and only records applicationOpenedAt; only
 * the user's explicit "Yes" marks the record Applied; Applied keeps View application + Undo. A source
 * with no application link (Adzuna) gets the listing link and a manual "Already applied?".
 */
export function WorkspaceAction({ record, deferred, onOpenApplication, onConfirmApplied, onUndoApplied }: ActionProps) {
  const { opportunity } = record;
  const stage = applicationStage(record);
  const applicationUrl = opportunity.applicationUrl;

  if (stage === "applied") {
    const link = applicationUrl ?? opportunity.originalUrl;
    return (
      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
        {link && (
          <a href={link} target="_blank" rel="noopener noreferrer" className={SECONDARY_LINK}>
            {applicationUrl ? "View application" : "View original listing"} <ExternalLink size={13} strokeWidth={1.75} className="motion-nudge-out" />
          </a>
        )}
        <button onClick={onUndoApplied} className={QUIET_BUTTON}>
          Undo — mark as not applied
        </button>
      </div>
    );
  }

  if (!applicationUrl) {
    return (
      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
        <button onClick={onConfirmApplied} className={QUIET_BUTTON}>
          Already applied? Mark as applied
        </button>
        {opportunity.originalUrl && (
          <a href={opportunity.originalUrl} target="_blank" rel="noopener noreferrer" className={SECONDARY_LINK} title="Aora doesn't have a direct application link for this listing — the original listing is the way to apply.">
            View original listing <ExternalLink size={13} strokeWidth={1.75} className="motion-nudge-out" />
          </a>
        )}
      </div>
    );
  }

  const destination = applicationDestinationLine(opportunity);
  return (
    <div className="flex flex-col items-end gap-1.5">
      <div className="flex flex-wrap items-center justify-end gap-x-4 gap-y-2">
      {stage === "application_opened" && deferred && (
        <button onClick={onConfirmApplied} className={QUIET_BUTTON}>
          Submitted it? Mark as applied
        </button>
      )}
      <a
        href={applicationUrl}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onOpenApplication}
        onAuxClick={(e) => {
          if (e.button === 1) onOpenApplication();
        }}
        className={PRIMARY_LINK}
      >
        Continue to application <ExternalLink size={13} strokeWidth={1.75} className="motion-nudge-out" />
      </a>
      </div>
      {destination && <span className="text-label text-ink-tertiary">{destination}</span>}
    </div>
  );
}

/** Shown under the header once the application has been opened, until answered (or deferred this visit). */
export function SubmitPrompt({ record, onConfirmApplied, onDefer }: { record: OpportunityRecord; onConfirmApplied: () => void; onDefer: () => void }) {
  const opened = formatDayMonth(record.applicationOpenedAt);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-card bg-accent-subtle px-4 py-3 ring-1 ring-accent/15">
      <p className="text-body text-ink">
        <span className="font-semibold">Did you submit it?</span>
        {opened && <span className="text-ink-secondary"> You opened the application on {opened}.</span>}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="accent" size="sm" onClick={onConfirmApplied}>
          Yes, mark as applied
        </Button>
        <Button variant="secondary" size="sm" onClick={onDefer} className="border-border shadow-control">
          Not yet
        </Button>
      </div>
    </div>
  );
}
