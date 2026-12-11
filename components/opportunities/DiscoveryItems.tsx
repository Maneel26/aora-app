"use client";

import { useId, useState } from "react";
import { ArrowRight, Bookmark, Check } from "lucide-react";
import { Opportunity } from "@/lib/types";
import { ApplicationStatus } from "@/lib/applications/types";
import { formatPostedMonthYear, formatPostedShort, formatSalaryCompact } from "@/lib/format";
import { daysSincePublished } from "@/lib/jobs/freshness";
import { feedFreshness } from "./filters";
import { WORK_LABEL } from "./ListingSignals";
import { StatusTag } from "./OpportunityRow";

/**
 * Stage 47 — the two representations of an opportunity on the discovery page:
 *   NewCard      editorial: company anchor (monogram tile), role as headline, labelled Save and
 *                "View role" separated by spacing alone (no footer rule).
 *   CatalogueRow browsing: role first, then company and stated facts; age / Save / → as one aligned
 *                cluster; a rounded surface only appears on hover / selection.
 * Both open the same role drawer through one accessible shape: the role title is a real <button>
 * whose hit area is stretched over the item (::after), so the item is one click target while Save
 * stays an independent sibling button. Only facts the listing states are shown — never dashes.
 */

export type DiscoverySurface = "new" | "all";

interface ItemProps {
  opportunity: Opportunity;
  selected: boolean;
  saved: boolean;
  status: ApplicationStatus;
  /** Analysed this session and classified not_relevant — recedes in place, never removed. */
  deemphasized?: boolean;
  onOpen: () => void;
  onToggleSave: () => void;
}

/** "Hybrid" is dropped when the location already says it ("Remote UK" + Remote). */
export function placeLine(o: Opportunity): string | null {
  const work = o.workArrangement ? WORK_LABEL[o.workArrangement] : null;
  const parts = [o.location, work && !(o.location ?? "").toLowerCase().includes(work.toLowerCase()) ? work : null].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Long-running roles (verified open, posted > 60 days ago) say so plainly, with their original month. */
export function ageLabel(o: Opportunity): { short: string; detail: string | null } {
  if (feedFreshness(o) === "long_running") return { short: "Still open", detail: `Posted ${formatPostedMonthYear(o.createdAt)}` };
  return { short: formatPostedShort(o.createdAt) ?? "Date not stated", detail: null };
}

/** Age as scannable small-caps metadata: "Today", "1 day", "18 days", "Still open". Never "old"/"stale". */
export function ageCaps(o: Opportunity, now = Date.now()): string {
  if (feedFreshness(o, now) === "long_running") return "Still open";
  const days = daysSincePublished(o.createdAt, now);
  if (days == null) return "Date not stated";
  if (days === 0) return "Today";
  return `${days} ${days === 1 ? "day" : "days"}`;
}

/** First letter or digit of the company — a typographic anchor, never presented as a logo. */
export function monogram(company: string | null): string | null {
  const match = company?.match(/[\p{L}\p{N}]/u);
  return match ? match[0].toUpperCase() : null;
}

/** Native tooltip only when the title is actually cut off (ellipsis / line clamp) — never by default. */
function titleIfTruncated(e: { currentTarget: HTMLElement }, full: string) {
  const el = e.currentTarget;
  el.title = el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1 ? full : "";
}

/**
 * The open button: its ::after covers the item, so the whole card/row is the click target. It sits at
 * z-index 1 — above decorative content that animates or moves (status tags fade in, "View role" and
 * the arrows translate; each would otherwise paint over it and swallow the click) — while Save, at
 * z-10, stays independently clickable above it.
 */
const OPEN_BUTTON = "text-left cursor-pointer after:absolute after:inset-0 after:z-[1] after:content-[''] focus-visible:outline-none";
/** Keyboard focus on the open button rings the whole item, not just the title text. */
const ITEM_FOCUS = "has-[[data-open]:focus-visible]:outline-2 has-[[data-open]:focus-visible]:outline-focus-ring";
const CARD_FOCUS = `${ITEM_FOCUS} has-[[data-open]:focus-visible]:outline-offset-2`;
const ROW_FOCUS = `${ITEM_FOCUS} has-[[data-open]:focus-visible]:-outline-offset-2`;

const COMPANY = "truncate text-caption font-semibold uppercase tracking-[0.08em] text-ink-secondary";

/**
 * Bookmark toggle. Icon-only by default (quiet until the item is hovered/focused; always visible on
 * touch screens and once saved), or labelled ("Save" / "Saved") in the New card footer. The pop
 * plays only for a Save the person just made, never on page load.
 */
export function SaveToggle({ saved, onToggle, label, labelled = false }: { saved: boolean; onToggle: () => void; label: string; labelled?: boolean }) {
  const [pop, setPop] = useState(false);
  return (
    <button
      type="button"
      onClick={() => {
        setPop(!saved);
        onToggle();
      }}
      aria-label={saved ? `Remove ${label} from saved` : `Save ${label}`}
      aria-pressed={saved}
      title={saved ? "Saved" : "Save"}
      className={`relative z-10 flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-[6px] motion-interactive motion-press-icon cursor-pointer ${
        labelled ? "-ml-2 px-2 text-label font-medium" : "w-8"
      } ${
        saved
          ? "text-accent hover:bg-accent-soft"
          : labelled
            ? "text-ink-secondary hover:bg-wash hover:text-ink"
            : "text-ink-tertiary/60 hover:bg-wash hover:text-ink group-hover:text-ink-secondary group-has-[:focus-visible]:text-ink-secondary [@media(hover:none)]:text-ink-secondary"
      }`}
    >
      <Bookmark key={String(saved)} size={15} strokeWidth={1.75} fill={saved ? "currentColor" : "none"} className={saved && pop ? "aora-pop" : ""} />
      {labelled && (
        <span key={saved ? "saved" : "save"} className="motion-swap">
          {saved ? "Saved" : "Save"}
        </span>
      )}
    </button>
  );
}

/**
 * The one personality detail (Stage 47): at rest a card offers just "→"; on hover or keyboard focus
 * "View role" fades in beside it (its width is always reserved, so nothing shifts) and the arrow
 * nudges 3px. Touch screens show the words permanently. While the drawer is open on this card it
 * stays revealed, in indigo.
 */
function ViewRole({ selected, ink }: { selected: boolean; ink: string }) {
  return (
    <span aria-hidden="true" className={`inline-flex shrink-0 items-center gap-1 text-label font-medium ${selected ? "text-accent" : ink}`}>
      <span
        className={`motion-interactive ${
          selected
            ? "translate-x-0 opacity-100"
            : "translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100 group-has-[[data-open]:focus-visible]:translate-x-0 group-has-[[data-open]:focus-visible]:opacity-100 [@media(hover:none)]:translate-x-0 [@media(hover:none)]:opacity-100"
        }`}
      >
        View role
      </span>
      <ArrowRight size={15} strokeWidth={1.75} className={selected ? "translate-x-[3px] motion-interactive" : "motion-nudge-lg"} />
    </span>
  );
}

/** Explicit UK sponsorship offer — the only fact that becomes a small signal (green = stated fact). */
function SponsorshipSignal() {
  return (
    <span
      className="inline-flex h-6 items-center gap-1 rounded-[6px] bg-opp-signal-surface px-2 text-label font-medium text-opp-signal"
    >
      <Check aria-hidden="true" size={12} strokeWidth={2.5} />
      Sponsorship offered
    </span>
  );
}

/* ---------- New for you ---------- */

/** Four related cool tints, assigned by position — never derived from the company. */
const NEW_TINTS = [
  { card: "bg-opp-new-1 hover:bg-opp-new-1-hover hover:ring-opp-new-1-edge", tile: "bg-opp-new-1-tile text-opp-new-1-ink group-hover:bg-opp-new-1-edge", ink: "text-opp-new-1-ink" },
  { card: "bg-opp-new-2 hover:bg-opp-new-2-hover hover:ring-opp-new-2-edge", tile: "bg-opp-new-2-tile text-opp-new-2-ink group-hover:bg-opp-new-2-edge", ink: "text-opp-new-2-ink" },
  { card: "bg-opp-new-3 hover:bg-opp-new-3-hover hover:ring-opp-new-3-edge", tile: "bg-opp-new-3-tile text-opp-new-3-ink group-hover:bg-opp-new-3-edge", ink: "text-opp-new-3-ink" },
  { card: "bg-opp-new-4 hover:bg-opp-new-4-hover hover:ring-opp-new-4-edge", tile: "bg-opp-new-4-tile text-opp-new-4-ink group-hover:bg-opp-new-4-edge", ink: "text-opp-new-4-ink" },
];

/**
 * Company anchor (monogram tile + small caps + age) → the role as the card's headline → place and
 * one stated fact (sponsorship signal, else salary) → labelled Save · View role, set apart by space.
 */
export function NewCard({ opportunity: o, selected, saved, status, deemphasized = false, onOpen, onToggleSave, tint = 0 }: ItemProps & { tint?: number }) {
  const metaId = useId();
  const t = NEW_TINTS[tint % NEW_TINTS.length];
  const place = placeLine(o);
  const salary = formatSalaryCompact(o);
  const posted = formatPostedShort(o.createdAt);
  const mark = monogram(o.company);
  return (
    <article
      data-opportunity={o.id}
      data-surface="new"
      className={`group relative flex flex-col rounded-card px-5 pb-2 pt-4 motion-interactive ${CARD_FOCUS} ${t.card} ${selected ? "ring-2 ring-accent" : "ring-1 ring-transparent"} ${
        deemphasized ? "opacity-50 hover:opacity-90" : ""
      }`}
    >
      <div className="flex items-center gap-2.5">
        {mark && (
          <span aria-hidden="true" className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] text-meta font-semibold motion-interactive ${t.tile}`}>
            {mark}
          </span>
        )}
        <p className={`${COMPANY} min-w-0 flex-1`}>{o.company ?? "Company not stated"}</p>
        {posted && <p className={`shrink-0 text-label font-medium ${t.ink}`}>{posted}</p>}
      </div>
      <h3 className="mt-2.5 text-title tracking-[-0.015em] text-ink">
        <button type="button" data-open aria-pressed={selected} aria-describedby={metaId} onClick={onOpen} className={`${OPEN_BUTTON} line-clamp-2`} onMouseEnter={(e) => titleIfTruncated(e, o.title)}>
          {o.title}
        </button>
      </h3>
      <div id={metaId} className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="sr-only">{`${o.company ?? "Company not stated"}. New this week${posted ? `, posted ${posted.toLowerCase()}` : ""}.`}</span>
        {status !== "none" && <StatusTag status={status} />}
        {place && <span className="text-meta text-ink-secondary">{place}</span>}
        {o.sponsorshipStatus === "confirmed" ? <SponsorshipSignal /> : salary && <span className="text-meta font-medium text-ink tabular-nums">{salary}</span>}
      </div>
      <div className="mt-auto flex items-center justify-between pt-5">
        <SaveToggle saved={saved} onToggle={onToggleSave} label={o.title} labelled />
        <ViewRole selected={selected} ink={t.ink} />
      </div>
    </article>
  );
}

/* ---------- All opportunities ---------- */

/**
 * A browsing row, role first (people scan for the role, then who and where): role (+ status) →
 * company → stated facts (place · salary, then "✓ Sponsorship offered" in green when the listing
 * states it). On the right one aligned cluster: age in small caps · Save · →. The text column is
 * capped (~60% of a wide catalogue) so lines stay scannable. At rest there is no box — a quiet hairline
 * between rows; hover resolves a rounded pale-violet surface (the hairlines step aside); selected = a
 * firmer violet surface with an indigo rail (Stage 46C). No height change, scale or shadow.
 */
export function CatalogueRow({ opportunity: o, selected, saved, status, deemphasized = false, onOpen, onToggleSave, entering = false }: ItemProps & { entering?: boolean }) {
  const metaId = useId();
  const place = placeLine(o);
  const salary = formatSalaryCompact(o);
  const age = ageCaps(o);
  const detail = ageLabel(o).detail;
  return (
    <article
      data-opportunity={o.id}
      data-surface="all"
      data-selected={selected || undefined}
      className={[
        "group relative -mx-3 flex items-center gap-4 rounded-[10px] px-3 py-3 motion-interactive md:gap-6",
        // The hairline lives on the row's top edge, inset to the text; it steps aside next to a hover/selected surface.
        "before:absolute before:inset-x-3 before:top-0 before:h-px before:bg-hairline-strong before:transition-opacity before:duration-(--motion-fast) first:before:hidden",
        "hover:before:opacity-0 [:hover+&]:before:opacity-0 data-[selected]:before:opacity-0 [[data-selected]+&]:before:opacity-0",
        ROW_FOCUS,
        selected ? "bg-opp-selected-surface" : "hover:bg-opp-row-hover active:bg-opp-selected-surface",
        deemphasized ? "opacity-50 hover:opacity-90" : "",
        entering ? "motion-content-in" : "",
      ].join(" ")}
    >
      <span aria-hidden="true" className={`motion-interactive absolute inset-y-3 left-0 w-[3px] rounded-full bg-accent ${selected ? "opacity-100" : "scale-y-50 opacity-0"}`} />
      <div className="min-w-0 flex-1">
        {/* Fixed line height: a status tag (24px) never makes the row taller than its title line. */}
        <div className="flex h-[22px] min-w-0 max-w-[680px] items-center gap-2">
          {/* Applied: the title steps back to secondary ink (still ≥ 7:1) — the role stays findable but quieter. */}
          <h3 className={`min-w-0 truncate text-item ${status === "applied" ? "text-ink-secondary" : "text-ink"}`}>
            {/* block + truncate on the button itself: an inline-block child would be cut mid-word, not ellipsed. */}
            <button type="button" data-open aria-pressed={selected} aria-describedby={metaId} onClick={onOpen} onMouseEnter={(e) => titleIfTruncated(e, o.title)} className={`${OPEN_BUTTON} block max-w-full truncate`}>
              {o.title}
            </button>
          </h3>
          <StatusTag status={status} />
        </div>
        <p className="mt-0.5 truncate text-meta font-medium text-ink-secondary">
          {o.company ?? "Company not stated"}
          {/* Phones: the age joins the company line (the right-hand cluster keeps only Save). */}
          <span className="font-normal text-ink-tertiary sm:hidden"> · {age}</span>
        </p>
        <p id={metaId} className="mt-0.5 flex min-w-0 max-w-[680px] flex-wrap items-center gap-x-3 gap-y-0.5 text-meta text-ink-tertiary">
          <span className="sr-only">{`${o.company ?? "Company not stated"}. ${age === "Still open" || age === "Date not stated" ? age : `Posted ${age} ago`}${detail ? `, ${detail.toLowerCase()}` : ""}.`}</span>
          {(place || salary) && (
            <span className="min-w-0 truncate">
              {place}
              {place && salary && <span aria-hidden="true" className="px-1.5">·</span>}
              {salary && <span className="font-medium text-ink-secondary tabular-nums">{salary}</span>}
            </span>
          )}
          {o.sponsorshipStatus === "confirmed" && (
            <span className="inline-flex shrink-0 items-center gap-1 font-medium text-opp-signal">
              <Check aria-hidden="true" size={12} strokeWidth={2.5} />
              Sponsorship offered
            </span>
          )}
        </p>
      </div>
      <div className="-mr-1 flex shrink-0 items-center gap-1">
        <p className="mr-2 hidden w-[84px] text-right text-meta text-ink-tertiary tabular-nums sm:block">{age}</p>
        <SaveToggle saved={saved} onToggle={onToggleSave} label={o.title} />
        <span className="hidden w-5 justify-center sm:flex">
          <ArrowRight aria-hidden="true" size={16} strokeWidth={1.75} className={`shrink-0 ${selected ? "translate-x-[3px] text-accent motion-interactive" : "motion-nudge-lg text-ink-tertiary"}`} />
        </span>
      </div>
    </article>
  );
}
