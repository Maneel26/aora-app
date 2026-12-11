"use client";

import { ReactNode, useRef } from "react";
import { X } from "lucide-react";
import { useObjectSwitch, usePresence } from "@/components/ui/usePresence";
import { useLayerFocus } from "@/components/ui/useLayerFocus";
import { useEscapeLayer } from "@/components/ui/useEscapeLayer";
import { DESKTOP_QUERY, useMediaQuery } from "@/components/ui/useMediaQuery";

interface WorkspaceDrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  /** Sits under the title, above the scrolling body (e.g. a summary line and filter). */
  header?: ReactNode;
  /** Optional mark beside the title (e.g. the project tile on My experience). */
  leading?: ReactNode;
  /** "narrow" (520–660px, 45vw) for reading-measure content such as the My experience project drawer; its subtitle wraps and reads as body text. */
  width?: "default" | "narrow";
  /**
   * "tool" (default): a modal layer — backdrop, focus kept inside, a backdrop click closes it (job
   * description, authoring sheets). "detail": the detail of an object chosen from the page beside it
   * (a project, a requirement) — on desktop no backdrop, so the person can pick another object while
   * it stays open; on phones it is full-screen and modal like a tool.
   */
  kind?: "tool" | "detail";
  /** Identity of the object shown. Changing it while open swaps the content inside the same shell. */
  objectKey?: string | null;
  children: ReactNode;
}

/**
 * The right-hand drawer — same floating sheet as the Opportunities details drawer: 8px inside the
 * frame, hairline edge, overlay shadow, its own scroll. Stage 46C: it resolves into place from 16px
 * (24px on phones) over --motion-panel, leaves faster over --motion-panel-exit and only then unmounts
 * (inert meanwhile); switching object keeps the shell and fades the new content in; focus moves in on
 * open and returns to what opened it on close. Escape closes it.
 */
export function WorkspaceDrawer({ open, onClose, title, subtitle, header, leading, width = "default", kind = "tool", objectKey = null, children }: WorkspaceDrawerProps) {
  const { mounted, dataState, interactive } = usePresence(open);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const modal = kind === "tool" || !desktop;
  const layerRef = useRef<HTMLDivElement>(null);
  useLayerFocus(layerRef, open, { objectKey, trap: modal });

  // Content swaps (not first open) get the switch fade; the very first content rides the shell entrance.
  const switching = useObjectSwitch(open, objectKey);

  useEscapeLayer(open, onClose);

  if (!mounted) return null;

  return (
    <>
      <div aria-hidden="true" onClick={onClose} data-state={dataState} className={`motion-scrim fixed inset-0 z-30 bg-scrim ${modal ? "" : "lg:hidden"}`} />
      <div
        ref={layerRef}
        role="dialog"
        aria-modal={modal}
        aria-label={title}
        tabIndex={-1}
        inert={!interactive}
        data-state={dataState}
        className={`motion-panel fixed inset-0 z-40 flex flex-col overflow-hidden bg-paper-raised shadow-overlay focus:outline-none lg:inset-y-2 lg:left-auto lg:right-2 ${width === "narrow" ? "lg:w-[clamp(520px,45vw,660px)]" : "lg:w-[clamp(500px,46vw,680px)]"} lg:rounded-[12px] lg:border lg:border-border`}
      >
        <div key={objectKey ?? "content"} className={`flex min-h-0 flex-1 flex-col ${switching ? "motion-switch" : ""}`}>
          <div className="shrink-0 border-b border-border px-6 pb-4 pt-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-4">
                {leading}
                <div className="min-w-0">
                  <h2 className="text-title tracking-[-0.02em] text-ink">{title}</h2>
                  {subtitle && <p className={`mt-0.5 ${width === "narrow" ? "text-body text-ink-secondary" : "truncate text-meta text-ink-tertiary"}`}>{subtitle}</p>}
                </div>
              </div>
              <button
                onClick={onClose}
                aria-label="Close"
                className="-mr-2 -mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-control text-ink-tertiary motion-interactive motion-press-icon hover:bg-paper-hover hover:text-ink cursor-pointer"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
            {header && <div className="mt-3">{header}</div>}
          </div>
          <div className="flex-1 overflow-y-auto scroll-area px-6 pb-8 pt-2">{children}</div>
        </div>
      </div>
    </>
  );
}
