"use client";

import { Dispatch, ReactNode, RefObject, SetStateAction, useEffect, useState } from "react";
import { Check, ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { WorkArrangement } from "@/lib/types";
import {
  AvailableLocations,
  FacetCounts,
  FilterState,
  POSTED_OPTIONS,
  PostedFilter,
  SALARY_BANDS,
  SalaryBand,
  SortOption,
  WORK_TYPES,
  activeFilterCount,
  activeFilterTokens,
  clearFilters,
} from "./filters";
import { Button } from "@/components/ui/Button";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "salary", label: "Salary" },
];

const LIST_PREVIEW = 6;

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
}

/*
 * ---------- The Browse opportunities toolbar (Stage 47) ----------
 * Only three controls: SEARCH (the anchor, the only input surface), FILTERS (opens the panel; shows a
 * count when filters are applied) and SORT. Every filter lives in the panel; applied values show as
 * removable tokens under the toolbar while the panel is closed.
 */

/** Search (title + company). ⌘K / Ctrl K focuses it from anywhere on the page — the hint is real. */
export function CatalogueSearch({ value, onChange, inputRef, onShortcut }: { value: string; onChange: (value: string) => void; inputRef: RefObject<HTMLInputElement | null>; onShortcut?: () => void }) {
  const [shortcut, setShortcut] = useState("Ctrl K");
  useEffect(() => {
    // navigator is browser-only; set after mount so server and first client render agree.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setShortcut("⌘K");
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        onShortcut?.();
        inputRef.current?.focus({ preventScroll: true });
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inputRef, onShortcut]);

  return (
    <div className="relative min-w-0">
      <Search aria-hidden="true" size={16} strokeWidth={1.75} className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Search roles or companies"
        aria-label="Search roles or companies"
        className="h-10 w-full rounded-[9px] bg-paper-raised pl-10 pr-14 text-body text-ink shadow-control ring-1 ring-hairline-strong motion-interactive placeholder:text-ink-tertiary hover:ring-border-strong focus:outline-none focus:ring-2 focus:ring-accent/60"
      />
      <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden h-5 -translate-y-1/2 items-center rounded-[4px] bg-wash px-1.5 font-sans text-caption text-ink-tertiary sm:flex">
        {shortcut}
      </kbd>
    </div>
  );
}

/** Filters and Sort share one quiet, defined control shape — secondary to the search field beside them. */
const TOOL = "inline-flex h-10 shrink-0 items-center gap-2 rounded-[9px] px-3.5 text-meta font-medium shadow-control ring-1 motion-interactive motion-press cursor-pointer";

/** Opens the Filters panel. Its count = applied filter dimensions (filters.activeFilterCount). */
export function FiltersButton({ filters, open, onToggle }: { filters: FilterState; open: boolean; onToggle: () => void }) {
  const count = activeFilterCount(filters);
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-expanded={open}
      aria-controls="filters-panel"
      aria-label={count > 0 ? `Filters, ${count} applied` : "Filters"}
      className={`${TOOL} ${open ? "bg-accent-soft text-accent-strong ring-accent/30" : "bg-paper-raised text-ink ring-hairline-strong hover:ring-border-strong"}`}
    >
      <SlidersHorizontal aria-hidden="true" size={15} strokeWidth={1.75} className={open ? "" : "text-ink-tertiary"} />
      Filters
      {count > 0 && (
        <span key={count} className="motion-swap flex h-[18px] min-w-[18px] items-center justify-center rounded-[5px] bg-accent px-1 text-caption font-semibold text-on-accent tabular-nums">
          {count}
        </span>
      )}
    </button>
  );
}

/** "Newest ⌄" over a real <select> — native keyboard and screen reader; the accessible name says what it sorts. */
export function SortSelect({ filters, onChange }: { filters: FilterState; onChange: (filters: FilterState) => void }) {
  return (
    <label className={`${TOOL} relative bg-paper-raised pr-9 text-ink ring-hairline-strong hover:ring-border-strong focus-within:ring-2 focus-within:ring-accent/60`}>
      <select
        value={filters.sort}
        onChange={(e) => onChange({ ...filters, sort: e.target.value as SortOption })}
        aria-label="Sort opportunities"
        className="appearance-none bg-transparent font-medium cursor-pointer focus:outline-none"
      >
        {SORT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" size={14} strokeWidth={1.75} className="pointer-events-none absolute right-3 text-ink-tertiary" />
    </label>
  );
}

/**
 * Applied filters as removable tokens + a quiet "Clear all". Rendered only while filters are applied and
 * the panel is closed (the panel itself shows the state while open). Tokens enter with the Stage 46B chip
 * entrance; each ✕ removes its value from the latest filters.
 */
export function FilterTokens({ filters, onChange }: { filters: FilterState; onChange: Dispatch<SetStateAction<FilterState>> }) {
  const tokens = activeFilterTokens(filters);
  if (tokens.length === 0) return null;
  return (
    <div role="group" aria-label="Applied filters" className="flex flex-wrap items-center gap-1.5">
      {tokens.map((t) => (
        <span key={t.key} className="motion-chip-in inline-flex h-7 items-center gap-0.5 rounded-[7px] bg-accent-soft pl-2.5 pr-1 text-label font-medium text-accent-strong">
          {t.label}
          <button
            type="button"
            onClick={() => onChange((latest) => t.removeFrom(latest))}
            aria-label={`Remove filter: ${t.label}`}
            className="flex h-5 w-5 items-center justify-center rounded-[5px] motion-interactive motion-press-icon hover:bg-accent/15 cursor-pointer"
          >
            <X aria-hidden="true" size={12} strokeWidth={2} />
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={() => onChange((latest) => clearFilters(latest))}
        className="ml-1 inline-flex h-7 items-center rounded-[7px] px-2 text-label font-medium text-ink-tertiary motion-interactive motion-press hover:bg-wash hover:text-ink cursor-pointer"
      >
        Clear all
      </button>
    </div>
  );
}

/* ---------- Filters panel ---------- */

interface FilterPanelProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  locations: AvailableLocations;
  counts: FacetCounts;
  resultCount: number;
  onClose: () => void;
}

/** A group: heading (+ quiet "N selected"), optional note, options. Spacing — not rules — separates groups. */
function PanelSection({ title, note, selected, children }: { title: string; note?: string; selected?: number; children: ReactNode }) {
  return (
    <section className="px-4 pt-8 first:pt-6 last:pb-8">
      <div className="flex items-baseline justify-between gap-3 px-2.5">
        <h3 className="text-meta font-semibold text-ink">{title}</h3>
        {selected != null && selected > 0 && <span className="text-label text-ink-tertiary tabular-nums">{selected} selected</span>}
      </div>
      {note && <p className="mt-1.5 px-2.5 text-label text-ink-tertiary">{note}</p>}
      <div className="mt-3 flex flex-col gap-0.5">{children}</div>
    </section>
  );
}

/**
 * One selectable row over a real (visually hidden) checkbox or radio — keyboard, screen-reader and
 * selection semantics stay native and unchanged. One visual language for both: the whole row is the
 * target; selected = soft violet surface + check + stronger label (never colour alone); no checkbox
 * squares or radio circles. Counts sit quietly at the end of the row. The row is `relative` so the
 * visually-hidden input is positioned inside it — otherwise focusing it scrolls the page to reach it.
 */
function OptionRow({ type, checked, onChange, label, count, isDefault = false }: { type: "checkbox" | "radio"; checked: boolean; onChange: () => void; label: ReactNode; count?: number; isDefault?: boolean }) {
  // A chosen default ("Any", "Any time") is shown as current but not as an active filter: no violet.
  const filtering = checked && !isDefault;
  return (
    <label
      className={`relative grid h-9 cursor-pointer grid-cols-[16px_minmax(0,1fr)_auto] items-center gap-2 rounded-[8px] px-2.5 text-meta motion-interactive has-[:focus-visible]:outline-2 has-[:focus-visible]:-outline-offset-2 has-[:focus-visible]:outline-focus-ring ${
        filtering ? "bg-accent-soft font-medium text-ink" : checked ? "font-medium text-ink hover:bg-wash" : "text-ink-secondary hover:bg-wash hover:text-ink active:bg-paper-selected"
      }`}
    >
      <input type={type} checked={checked} onChange={onChange} className="sr-only" />
      <Check aria-hidden="true" size={14} strokeWidth={2.5} className={`motion-interactive ${filtering ? "text-accent-strong" : "text-ink-tertiary"} ${checked ? "opacity-100" : "scale-75 opacity-0"}`} />
      <span className="truncate">{label}</span>
      {count != null && <span className={`text-label tabular-nums ${filtering ? "text-accent-strong" : "text-ink-tertiary"}`}>{count}</span>}
    </label>
  );
}

function ShowMore({ onClick, children }: { onClick: () => void; children: ReactNode }) {
  return (
    <button onClick={onClick} className="mt-1 self-start rounded-[6px] px-2.5 py-1 text-label font-medium text-accent-strong motion-interactive hover:bg-wash cursor-pointer">
      {children}
    </button>
  );
}

/**
 * The Filters context panel (Stage 47 presentation): a fixed header ("Filters" + a quiet "N active"),
 * groups separated by spacing, selectable rows instead of form controls, and a fixed footer (Clear all ·
 * Show N). Only the body scrolls. Filters apply immediately (each change updates the list behind the
 * panel); "Show N opportunities" closes the panel and the N is the live result count. Counts are
 * literal numbers of listings carrying each value. Filtering logic lives in filters.ts — unchanged.
 */
export function FilterPanel({ filters, onChange, locations, counts, resultCount, onClose }: FilterPanelProps) {
  const [showAllPlaces, setShowAllPlaces] = useState(false);
  const [showAllCompanies, setShowAllCompanies] = useState(false);
  const [companyQuery, setCompanyQuery] = useState("");
  const set = <K extends keyof FilterState>(key: K, value: FilterState[K]) => onChange({ ...filters, [key]: value });
  const active = activeFilterCount(filters);

  const localities = [...locations.localities].sort((a, b) => (counts.localities[b] ?? 0) - (counts.localities[a] ?? 0) || a.localeCompare(b));
  const visibleLocalities = showAllPlaces ? localities : localities.slice(0, LIST_PREVIEW);

  const companyMatches = counts.companies.filter((c) => c.name.toLowerCase().includes(companyQuery.trim().toLowerCase()));
  const selectedFirst = [...companyMatches].sort((a, b) => Number(filters.companies.includes(b.name)) - Number(filters.companies.includes(a.name)));
  const visibleCompanies = showAllCompanies || companyQuery ? selectedFirst : selectedFirst.slice(0, LIST_PREVIEW);

  return (
    <div id="filters-panel" className="flex h-full flex-col">
      <div className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-hairline-strong px-5">
        <div className="min-w-0">
          <h2 className="text-heading font-semibold text-ink">Filters</h2>
          {active > 0 && (
            <p key={active} className="motion-swap text-label text-ink-tertiary tabular-nums">
              {active} active
            </p>
          )}
        </div>
        <button
          onClick={onClose}
          aria-label="Close filters"
          className="-mr-1.5 flex h-7 w-7 items-center justify-center rounded-[6px] text-ink-tertiary motion-interactive motion-press-icon hover:bg-paper-hover hover:text-ink cursor-pointer"
        >
          <X size={16} strokeWidth={1.75} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto scroll-area">
        <PanelSection title="Location" selected={filters.locationCountries.length + filters.locationLocalities.length}>
          {/* V1 is UK-only, so a single-country feed shows places only; the country group returns if the feed ever spans more than one. */}
          {locations.countries.length > 1 && <p className="mb-0.5 text-caption font-semibold uppercase tracking-[0.06em] text-ink-tertiary">Country</p>}
          {locations.countries.length > 1 && locations.countries.map((country) => (
            <OptionRow
              key={country.code}
              type="checkbox"
              checked={filters.locationCountries.includes(country.code)}
              onChange={() => set("locationCountries", toggle(filters.locationCountries, country.code))}
              label={country.name}
              count={counts.countries[country.code]}
            />
          ))}
          {visibleLocalities.length > 0 && locations.countries.length > 1 && <p className="mb-0.5 mt-2.5 text-caption font-semibold uppercase tracking-[0.06em] text-ink-tertiary">City / area</p>}
          {visibleLocalities.map((locality) => (
            <OptionRow
              key={locality}
              type="checkbox"
              checked={filters.locationLocalities.includes(locality)}
              onChange={() => set("locationLocalities", toggle(filters.locationLocalities, locality))}
              label={locality}
              count={counts.localities[locality]}
            />
          ))}
          {localities.length > LIST_PREVIEW && (
            <ShowMore onClick={() => setShowAllPlaces((v) => !v)}>{showAllPlaces ? "Show fewer" : `Show all ${localities.length} places`}</ShowMore>
          )}
        </PanelSection>

        <PanelSection title="Salary" note="Compared in each listing's own currency." selected={filters.salaryBands.length}>
          <OptionRow type="radio" checked={filters.salaryBands.length === 0} onChange={() => set("salaryBands", [])} label="Any" isDefault />
          {SALARY_BANDS.map((band) => (
            <OptionRow
              key={band.value}
              type="checkbox"
              checked={filters.salaryBands.includes(band.value)}
              onChange={() => set("salaryBands", toggle<SalaryBand>(filters.salaryBands, band.value))}
              label={band.label}
              count={counts.salaryBands[band.value]}
            />
          ))}
        </PanelSection>

        <PanelSection title="Work arrangement" note="Only roles whose listing states it." selected={filters.workTypes.length}>
          <OptionRow type="radio" checked={filters.workTypes.length === 0} onChange={() => set("workTypes", [])} label="Any" isDefault />
          {WORK_TYPES.map((wt) => (
            <OptionRow
              key={wt.value}
              type="checkbox"
              checked={filters.workTypes.includes(wt.value)}
              onChange={() => set("workTypes", toggle<WorkArrangement>(filters.workTypes, wt.value))}
              label={wt.label}
              count={counts.workTypes[wt.value]}
            />
          ))}
        </PanelSection>

        {/* The two checks that used to be toolbar shortcuts — same filter dimensions, now only here. */}
        <PanelSection title="Listing" note="Only what the listing itself states." selected={Number(filters.sponsorshipOffered) + Number(filters.salaryListed)}>
          <OptionRow type="checkbox" checked={filters.sponsorshipOffered} onChange={() => set("sponsorshipOffered", !filters.sponsorshipOffered)} label="Sponsorship offered" count={counts.sponsorshipOffered} />
          <OptionRow type="checkbox" checked={filters.salaryListed} onChange={() => set("salaryListed", !filters.salaryListed)} label="Salary stated" count={counts.salaryListed} />
        </PanelSection>

        <PanelSection title="Posted">
          {POSTED_OPTIONS.map((opt) => (
            <OptionRow key={opt.value} type="radio" checked={filters.posted === opt.value} onChange={() => set("posted", opt.value as PostedFilter)} label={opt.label} isDefault={opt.value === "any"} />
          ))}
        </PanelSection>

        <PanelSection title="Company" selected={filters.companies.length}>
          <div className="relative mb-1.5 px-0.5">
            <Search size={14} strokeWidth={1.75} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
            <input
              type="search"
              value={companyQuery}
              onChange={(e) => setCompanyQuery(e.target.value)}
              placeholder="Search companies"
              aria-label="Search companies"
              className="h-8 w-full rounded-control border border-border bg-paper-raised pl-8 pr-2 text-meta text-ink motion-interactive placeholder:text-ink-tertiary hover:border-border-strong focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15"
            />
          </div>
          {visibleCompanies.length === 0 && <p className="py-1.5 text-meta text-ink-tertiary">No companies match.</p>}
          {visibleCompanies.map((company) => (
            <OptionRow
              key={company.name}
              type="checkbox"
              checked={filters.companies.includes(company.name)}
              onChange={() => set("companies", toggle(filters.companies, company.name))}
              label={company.name}
              count={company.count}
            />
          ))}
          {!companyQuery && counts.companies.length > LIST_PREVIEW && (
            <ShowMore onClick={() => setShowAllCompanies((v) => !v)}>{showAllCompanies ? "Show fewer" : `Show all ${counts.companies.length} companies`}</ShowMore>
          )}
        </PanelSection>
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-hairline-strong bg-paper-raised px-4 py-3">
        <Button variant="ghost" onClick={() => onChange(clearFilters(filters))} disabled={active === 0} className="text-meta">
          Clear all
        </Button>
        <Button variant="accent" onClick={onClose} className="ml-auto min-w-[55%] whitespace-nowrap px-4 tabular-nums">
          <span key={resultCount} className="motion-swap">
            Show {resultCount} opportunit{resultCount === 1 ? "y" : "ies"}
          </span>
        </Button>
      </div>
    </div>
  );
}
