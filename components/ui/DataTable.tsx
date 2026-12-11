import { ReactNode } from "react";
import { ChevronRight } from "lucide-react";

/**
 * Aora's one list-table pattern (Stage 37), shared by Opportunities and Applications so the two can't
 * drift apart: a white surface, a quiet uppercase column header, full-width 1px row dividers, 18/20px
 * row padding, a hover wash, and a trailing chevron that says the row opens something. Columns switch
 * on the table's own width (the surface is an `@container`, breakpoint 760px); below it, rows stack.
 */

export const TABLE_ROW =
  "group relative border-b border-border px-5 py-[18px] last:border-b-0 motion-interactive motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring";

/**
 * Rows that open something (Stage 46B): a quiet hover surface, a firmer surface while pressed — never
 * a scale, lift or height change — and the trailing chevron nudges 2px (RowChevron).
 */
export const TABLE_ROW_INTERACTIVE = "hover:bg-row-hover active:bg-paper-hover";

/** Row title and secondary line — the same type on every table. */
// Title 14/600 ink → secondary line 13/400 in secondary ink: weight and contrast separate the two
// levels, so the title scans without being large and the company still reads comfortably.
export const TABLE_TITLE = "truncate text-item font-semibold text-ink";
export const TABLE_META = "text-meta text-ink-secondary";

export function TableSurface({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`@container overflow-hidden rounded-card bg-paper-raised shadow-surface ring-1 ring-hairline ${className}`}>{children}</div>;
}

/** `grid` is the same column template the rows use; pass "" for unlabeled columns (actions, chevron). */
export function TableHeader({ grid, columns }: { grid: string; columns: string[] }) {
  return (
    <div className={`hidden border-b border-border px-5 py-3 text-caption font-semibold uppercase tracking-[0.06em] text-ink-tertiary ${grid}`}>
      {columns.map((c, i) => (
        <span key={i}>{c}</span>
      ))}
    </div>
  );
}

/** `active`: the row whose detail drawer is open — the chevron stays nudged and indigo, pointing at it (Stage 46C). */
export function RowChevron({ active = false }: { active?: boolean }) {
  return (
    <ChevronRight
      aria-hidden="true"
      size={16}
      strokeWidth={1.75}
      className={`hidden @min-[760px]:block ${active ? "translate-x-0.5 text-accent motion-interactive" : "motion-nudge text-ink-tertiary"}`}
    />
  );
}
