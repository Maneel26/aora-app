"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, CircleCheck, EyeOff, ExternalLink, MapPin, MoreHorizontal, X } from "lucide-react";
import { Opportunity } from "@/lib/types";
import { formatCheckedAt, formatPostedMonthYear, formatPostedShort, formatSalary, sourceLabel } from "@/lib/format";
import { feedFreshness } from "./filters";
import { ApplicationStatus } from "@/lib/applications/types";
import { OpportunityIntelligencePayload } from "@/lib/opportunity-intelligence/types";
import { Button } from "@/components/ui/Button";
import { ListingSignals, WORK_LABEL } from "./ListingSignals";
import { StatusTag } from "./OpportunityRow";
import { SheetTabs, SheetTabId } from "./drawer/SheetTabs";
import { OverviewTab } from "./drawer/OverviewTab";
import { JobDescriptionTab } from "./drawer/JobDescriptionTab";
import { AoraTab } from "./drawer/AoraTab";
import { AnalyzedSummary, useOpportunityIntelligence } from "./drawer/useOpportunityIntelligence";
import { useObjectSwitch, usePresence } from "@/components/ui/usePresence";
import { useLayerFocus } from "@/components/ui/useLayerFocus";
import { useEscapeLayer } from "@/components/ui/useEscapeLayer";
import { DESKTOP_QUERY, useMediaQuery } from "@/components/ui/useMediaQuery";

interface OpportunityDrawerProps {
  opportunity: Opportunity | null;
  saved: boolean;
  status: ApplicationStatus;
  onClose: () => void;
  onToggleSave: () => void;
  onMarkInterested: (payload: OpportunityIntelligencePayload | null) => void;
  onDismiss: () => void;
  onAnalyzed: (opportunityId: string, summary: AnalyzedSummary, payload: OpportunityIntelligencePayload) => void;
  /** When the job boards were last fetched successfully — the sheet's role was present in that fetch. */
  checkedAt: number;
}

/**
 * A fixed overlay sheet, not a grid column — the list never resizes or reflows when this opens
 * (Stage 14); on desktop there is no backdrop, so the list stays live beside it and choosing another
 * role swaps the content inside the same shell (non-modal there; full-screen and modal on phones).
 * Stage 46C: the shell resolves into place from 16px (24px on phones) over --motion-panel and leaves
 * faster; it stays mounted afterwards — hidden and inert — so the last role's analysis is kept
 * (`lastOpportunity`). Focus moves in on open and returns to the row on close.
 */
export function OpportunityDrawer({
  opportunity,
  saved,
  status,
  onClose,
  onToggleSave,
  onMarkInterested,
  onDismiss,
  onAnalyzed,
  checkedAt,
}: OpportunityDrawerProps) {
  const [lastOpportunity, setLastOpportunity] = useState<Opportunity | null>(null);
  const [trackedId, setTrackedId] = useState<string | null>(null);
  const [tab, setTab] = useState<SheetTabId>("overview");
  const bodyRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const open = opportunity != null;
  const { mounted, dataState, interactive } = usePresence(open);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  useLayerFocus(layerRef, open, { objectKey: opportunity?.id ?? null, trap: !desktop });
  const switched = useObjectSwitch(open, opportunity?.id ?? null);

  // Switching to a different opportunity (while the sheet may already be open) updates content
  // and resets to the Overview tab — done here, during render, not as a setState inside an
  // effect, so there's no stale-content flash.
  if (opportunity && opportunity.id !== trackedId) {
    setTrackedId(opportunity.id);
    setLastOpportunity(opportunity);
    setTab("overview");
  }

  useEscapeLayer(open, onClose);

  const display = opportunity ?? lastOpportunity;

  // The bookmark's confirmation pop is for an actual Save on this role — never for arriving at a role
  // that was already saved. Held in state so a later re-render can't cut the pop short.
  const [saveSeen, setSaveSeen] = useState<{ id: string | null; saved: boolean; pop: boolean }>({ id: null, saved, pop: false });
  if (display && (saveSeen.id !== display.id || saveSeen.saved !== saved)) {
    setSaveSeen({ id: display.id, saved, pop: saved && saveSeen.id === display.id && !saveSeen.saved });
  }

  const handleAnalyzed = useCallback(
    (summary: AnalyzedSummary, payload: OpportunityIntelligencePayload) => {
      if (display) onAnalyzed(display.id, summary, payload);
    },
    [display, onAnalyzed]
  );
  const { state: intelligenceState, retry } = useOpportunityIntelligence(display, handleAnalyzed);

  function changeTab(next: SheetTabId) {
    setTab(next);
    bodyRef.current?.scrollTo({ top: 0 });
  }

  function handleMarkInterested() {
    onMarkInterested(intelligenceState.status === "loaded" ? intelligenceState.payload : null);
  }

  if (!display) return null;

  const salary = formatSalary(display);
  const posted = formatPostedShort(display.createdAt);
  const longRunning = feedFreshness(display) === "long_running";
  // Long-running roles carry their original date on the "Verified open" line instead of the meta line.
  const postedLabel = longRunning ? null : posted ? `Posted ${posted === "Today" || posted === "Yesterday" ? posted.toLowerCase() : posted}` : null;
  const verifiedDetail = longRunning ? `Originally posted ${formatPostedMonthYear(display.createdAt)}` : null;

  return (
    <>
      <div aria-hidden="true" onClick={onClose} hidden={!mounted} data-state={dataState} className="motion-scrim fixed inset-0 z-30 bg-scrim lg:hidden" />

      {/* On desktop the sheet floats inside the workspace frame (8px in, 12px corners), aligned with
          the inset panel it sits over; full-screen below lg. The list stays visible and live beside it. */}
      <div
        ref={layerRef}
        role="dialog"
        aria-modal={!desktop}
        aria-label={`${display.title} details`}
        tabIndex={-1}
        hidden={!mounted}
        inert={!interactive}
        data-state={dataState}
        className="motion-panel fixed inset-0 z-40 flex flex-col overflow-hidden bg-paper-raised shadow-overlay focus:outline-none lg:inset-y-2 lg:left-auto lg:right-2 lg:w-[clamp(480px,44vw,640px)] lg:rounded-[12px] lg:border lg:border-border"
      >
        {/* Switching to another role swaps everything below inside the same shell (new key → the
            body starts at the top); only a switch gets the content fade — a fresh open rides the
            shell's own entrance. */}
        <div key={display.id} className={`flex min-h-0 flex-1 flex-col ${switched ? "motion-switch" : ""}`}>
        {/* Header: role → company → compact facts → actions → tabs. Source is tertiary; Dismiss
            lives in the overflow menu. Rhythm (46A): 4 / 12 / 8 / 20 / 24. */}
        <div className="shrink-0 border-b border-border px-6 pt-6">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex items-start gap-2.5">
                <h2 className="min-w-0 text-title tracking-[-0.02em] text-ink">{display.title}</h2>
                <span className="mt-1">
                  <StatusTag status={status} />
                </span>
              </div>
              <p className="mt-1 truncate text-body text-ink-secondary">{display.company ?? "Company not stated"}</p>
            </div>
            <div className="-mr-2 -mt-1 flex shrink-0 items-center">
              <OverflowMenu onDismiss={onDismiss} />
              <button
                onClick={onClose}
                aria-label="Close"
                className="flex h-8 w-8 items-center justify-center rounded-control text-ink-tertiary motion-interactive motion-press-icon hover:bg-paper-hover hover:text-ink cursor-pointer"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-meta text-ink-secondary">
            {[
              display.location && (
                <span key="loc" className="inline-flex items-center gap-1">
                  <MapPin size={13} strokeWidth={1.75} className="text-ink-tertiary" />
                  {display.location}
                </span>
              ),
              display.workArrangement && <span key="work">{WORK_LABEL[display.workArrangement]}</span>,
              salary && (
                <span key="salary" className="font-medium text-ink tabular-nums">
                  {salary}
                </span>
              ),
              postedLabel && <span key="posted">{postedLabel}</span>,
            ]
              .filter(Boolean)
              .flatMap((node, i) => (i === 0 ? [node] : [<span key={`sep-${i}`} aria-hidden="true" className="text-border-strong">·</span>, node]))}
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
            {/* "Verified open" means only this: the role was in the most recent successful fetch of the
                employer's ATS feed. It says nothing about whether anyone is reviewing applications. */}
            <span
              className="inline-flex items-center gap-1 text-label text-ink-secondary"
              title={`In the latest successful check of ${display.company ?? "the employer"}'s ${sourceLabel(display.source)} job board (${formatCheckedAt(checkedAt).toLowerCase()}). This only confirms the listing is still published.`}
            >
              <CircleCheck size={12} strokeWidth={2} className="text-success" />
              <span className="font-medium text-success">Verified open</span>
              {verifiedDetail && <span className="text-ink-tertiary">· {verifiedDetail}</span>}
            </span>
            <ListingSignals opportunity={display} includeWork={false} size="label" />
            <span className="text-label text-ink-tertiary">via {sourceLabel(display.source)}</span>
          </div>
          {longRunning && <p className="mt-1 text-label text-ink-tertiary">This is a long-running listing.</p>}

          <div className="mt-5 flex flex-wrap items-center gap-2">
            {status === "none" ? (
              <Button variant="accent" onClick={handleMarkInterested}>
                I&apos;m interested
              </Button>
            ) : (
              <Link href={`/applications/${encodeURIComponent(display.id)}`}>
                <Button variant="accent" className="group motion-swap">
                  Open in Applications
                  <ArrowRight size={15} strokeWidth={1.75} className="motion-nudge" />
                </Button>
              </Link>
            )}
            <Button
              variant="secondary"
              onClick={onToggleSave}
              aria-pressed={saved}
              className={`shadow-control ${saved ? "border-accent/35 bg-accent-subtle text-accent-strong hover:bg-accent-soft" : "border-border text-ink-secondary hover:border-border-strong hover:bg-paper-raised hover:text-ink"}`}
            >
              <Bookmark key={String(saved)} size={15} strokeWidth={1.75} fill={saved ? "currentColor" : "none"} className={saveSeen.pop ? "aora-pop" : ""} />
              <span key={`label-${saved}`} className="motion-swap">
                {saved ? "Saved" : "Save"}
              </span>
            </Button>
            {display.originalUrl && (
              <a
                href={display.originalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex h-9 items-center gap-1.5 rounded-control px-3 text-sm font-medium text-ink-secondary motion-interactive motion-press hover:bg-paper-hover hover:text-ink"
              >
                Original listing <ExternalLink size={13} strokeWidth={1.75} className="motion-nudge-out" />
              </a>
            )}
          </div>

          <div className="mt-6">
            <SheetTabs active={tab} onChange={changeTab} />
          </div>
        </div>

        <div ref={bodyRef} className="flex-1 overflow-y-auto scroll-area px-6 pb-8 pt-6">
          <div key={tab} className="motion-content-in">
            {tab === "overview" && <OverviewTab intelligenceState={intelligenceState} onViewAora={() => changeTab("aora")} onRetry={retry} />}
            {tab === "description" && <JobDescriptionTab opportunity={display} />}
            {tab === "aora" && <AoraTab state={intelligenceState} onRetry={retry} onViewDescription={() => changeTab("description")} />}
          </div>
        </div>
        </div>
      </div>
    </>
  );
}

/** Secondary, rarely-used actions. Today that's only Dismiss (hide from this session's list). */
function OverflowMenu({ onDismiss }: { onDismiss: () => void }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(e: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  return (
    <div ref={rootRef} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="More actions"
        aria-haspopup="menu"
        aria-expanded={open}
        className={`flex h-8 w-8 items-center justify-center rounded-control motion-interactive motion-press-icon cursor-pointer ${open ? "bg-paper-hover text-ink" : "text-ink-tertiary hover:bg-paper-hover hover:text-ink"}`}
      >
        <MoreHorizontal size={18} strokeWidth={1.75} />
      </button>
      {open && (
        <div role="menu" className="animate-slide-in absolute right-0 top-full z-10 mt-1 w-48 rounded-card border border-border bg-paper-raised p-1 shadow-overlay">
          <button
            role="menuitem"
            onClick={() => {
              setOpen(false);
              onDismiss();
            }}
            className="flex h-8 w-full items-center gap-2 rounded-[6px] px-2.5 text-meta text-ink-secondary motion-interactive hover:bg-paper-hover hover:text-ink cursor-pointer"
          >
            <EyeOff size={14} strokeWidth={1.75} />
            Dismiss from list
          </button>
        </div>
      )}
    </div>
  );
}
