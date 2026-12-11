"use client";

import { useSlidingIndicator } from "./useSlidingIndicator";

export interface UnderlineTab<T extends string> {
  id: T;
  label: string;
  /** Optional factual count shown after the label — omitted when zero or absent. */
  count?: number;
}

interface UnderlineTabsProps<T extends string> {
  tabs: UnderlineTab<T>[];
  active: T;
  onChange: (id: T) => void;
  /** Draws the hairline the underline sits on. Off when the parent already provides the rule. */
  rule?: boolean;
  /** "lg" for page-level tabs (the feed's status); "md" inside panels. */
  size?: "md" | "lg";
  className?: string;
}

/**
 * The one tab style in Aora: text tabs at 550 (page-level 14px, in-panel 13.5px — the same weight
 * whether active or not, so selecting a tab never shifts its neighbours), the current one marked by a
 * 2px indigo underline and ink text; counts as small neutral badges (indigo-tinted on the active tab).
 * Never pills. Stage 46B: there is ONE underline, which glides to the selected tab (translate + scale
 * only); labels never move. A faint per-tab hairline still previews hover.
 */
export function UnderlineTabs<T extends string>({ tabs, active, onChange, rule = true, size = "md", className = "" }: UnderlineTabsProps<T>) {
  const { containerRef, position } = useSlidingIndicator(active);
  return (
    <div
      ref={containerRef}
      role="tablist"
      className={`relative flex items-center overflow-x-auto scroll-area ${size === "lg" ? "gap-6" : "gap-5"} ${rule ? "border-b border-border" : ""} ${className}`}
    >
      {tabs.map((tab) => {
        const selected = tab.id === active;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={selected}
            data-indicator-active={selected}
            onClick={() => onChange(tab.id)}
            className={`motion-interactive group relative -mb-px inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap cursor-pointer focus-visible:outline-offset-[-2px] ${
              size === "lg" ? "h-11 text-nav" : "h-10 text-tab"
            } ${selected ? "text-ink" : "text-ink-secondary hover:text-ink"}`}
          >
            {tab.label}
            {tab.count != null && tab.count > 0 && (
              <span
                key={tab.count}
                className={`motion-interactive motion-swap min-w-5 rounded-[5px] px-1.5 text-center text-caption font-medium leading-[18px] tabular-nums ${
                  selected ? "bg-accent-soft text-accent-strong" : "bg-paper-selected text-ink-tertiary group-hover:text-ink-secondary"
                }`}
              >
                {tab.count}
              </span>
            )}
            {/* Hover preview only — the selected tab's underline is the shared indicator below. */}
            {!selected && <span aria-hidden="true" className="motion-interactive absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-transparent group-hover:bg-border-strong" />}
          </button>
        );
      })}
      {position && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute -bottom-px left-0 h-0.5 w-px origin-left rounded-full bg-accent ${position.animate ? "motion-indicator" : ""}`}
          style={{ translate: `${position.x}px 0`, scale: `${position.width} 1` }}
        />
      )}
    </div>
  );
}
