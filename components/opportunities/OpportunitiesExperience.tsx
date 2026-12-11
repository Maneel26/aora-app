"use client";

import { Fragment, ReactNode, useCallback, useMemo, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import Link from "next/link";
import { Opportunity } from "@/lib/types";
import { formatCheckedAt } from "@/lib/format";
import { useListingReconciliation } from "@/lib/applications/useListingReconciliation";
import { useSearchPreferences } from "@/lib/search-preferences/useSearchPreferences";
import { useOpportunityRecords } from "@/lib/applications/useOpportunityRecords";
import { OpportunityIntelligencePayload } from "@/lib/opportunity-intelligence/types";
import { FeedHeader } from "./FeedHeader";
import { CatalogueSearch, FilterPanel, FilterTokens, FiltersButton, SortSelect } from "./FilterBar";
import { UnlistedRecordRow } from "./OpportunityRow";
import { CatalogueRow, DiscoverySurface } from "./DiscoveryItems";
import { ItemBindings, NewForYou } from "./DiscoverySections";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { usePresence } from "@/components/ui/usePresence";
import { useLayerFocus } from "@/components/ui/useLayerFocus";
import { useEscapeLayer } from "@/components/ui/useEscapeLayer";
import { DESKTOP_QUERY, useMediaQuery } from "@/components/ui/useMediaQuery";
import { ConnectionIllustration, EmptyState, SearchIllustration } from "@/components/brand/Illustrations";
import { OpportunityDrawer } from "./OpportunityDrawer";
import { AnalyzedSummary } from "./drawer/useOpportunityIntelligence";
import { DEFAULT_FILTERS, FilterState, activeFilterCount, availableLocations, clearFilters, facetCounts, feedFreshness } from "./filters";
import { CATALOGUE_BATCH, CatalogueView, catalogueFor, newForYou as selectNew, searchOpportunities } from "./discovery";

interface ProviderFailure {
  provider: string;
  message: string;
}

interface OpportunitiesExperienceProps {
  opportunities: Opportunity[];
  failedProviders: ProviderFailure[];
  fetchedAt: number;
  /** Discovery-level notices (updating) — shown under the page subtitle. */
  notices?: ReactNode;
}

/**
 * Stage 47 — Opportunities answers three questions, in this order:
 *   Where am I?                       "Opportunities" · "Roles matching your search brief" · Updated …
 *   What should I notice first?       New for you — three tinted cards ("View all N" is its one count)
 *   How do I find everything else?    Browse opportunities — Search · Filters · Sort, then All / Saved,
 *                                     then role-first rows, 12 at a time
 * Discovery → browsing: a search, an applied filter, the Saved view, or "View all" New hides New for
 * you and the browse list becomes the page; it returns with All and nothing searched or filtered.
 * Opening the Filters panel alone changes nothing. Counts appear once, where they're useful: the New
 * count on New for you; a result count only once the person has narrowed the list.
 */
export function OpportunitiesExperience({ opportunities, failedProviders, fetchedAt, notices }: OpportunitiesExperienceProps) {
  const { preferences } = useSearchPreferences();
  const { records, hydrated, isSaved, getStatus, toggleSaved, markInterested, captureIntelligence, applyListingChecks } = useOpportunityRecords();
  // Every successful refresh reconciles saved / interested / applied roles against their providers' current feeds.
  useListingReconciliation(records, hydrated, applyListingChecks, fetchedAt);
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [analyzedSummaries, setAnalyzedSummaries] = useState<Map<string, AnalyzedSummary>>(new Map());
  const [selected, setSelected] = useState<{ id: string; surface: DiscoverySurface } | null>(null);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [view, setView] = useState<CatalogueView>("all");
  // The list fades in as one surface when its collection changes — not on first render.
  const [viewChanged, setViewChanged] = useState(false);
  // The Filters context panel — docked beside the page on wide screens, a sheet on narrow ones.
  const [filtersOpen, setFiltersOpen] = useState(false);
  const browseRef = useRef<HTMLElement>(null);
  const browseHeadingRef = useRef<HTMLHeadingElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const idsWhere = useCallback(
    (pick: (r: (typeof records)[string]) => boolean) => {
      const ids = new Set<string>();
      for (const [id, record] of Object.entries(records)) if (pick(record)) ids.add(id);
      return ids;
    },
    [records]
  );
  const savedIds = useMemo(() => idsWhere((r) => r.saved), [idsWhere]);
  const interestedIds = useMemo(() => idsWhere((r) => r.status === "interested"), [idsWhere]);
  const appliedIds = useMemo(() => idsWhere((r) => r.status === "applied"), [idsWhere]);

  // Sponsorship (Stage 32B). A role whose listing explicitly rules out UK sponsorship is ALWAYS
  // hidden from the active feed — from the listing's own sentence, or from Aora's analysis of a role
  // already opened this session (never a new AI call made for this). Silence is never "unavailable".
  const sponsorshipHiddenIds = useMemo(() => {
    const ids = new Set<string>();
    for (const o of opportunities) if (o.sponsorshipStatus === "unavailable") ids.add(o.id);
    for (const [id, summary] of analyzedSummaries) if (summary.sponsorshipExplicitlyUnavailable) ids.add(id);
    return ids;
  }, [opportunities, analyzedSummaries]);

  // Active = present in the latest successful ATS fetch, not dismissed, not explicitly ruled out,
  // and no passed employer deadline (Stage 34).
  const active = useMemo(
    () => opportunities.filter((o) => !dismissedIds.has(o.id) && !sponsorshipHiddenIds.has(o.id) && feedFreshness(o) !== "closed"),
    [opportunities, dismissedIds, sponsorshipHiddenIds]
  );

  const newForYou = useMemo(() => selectNew(active, { brief: preferences, appliedIds }), [active, preferences, appliedIds]);

  const searched = useMemo(() => searchOpportunities(active, search), [active, search]);
  const roles = preferences.roles;
  const prioritiseSponsorship = preferences.sponsorship.prioritiseOffered;
  const context = useMemo(() => ({ savedIds, interestedIds, appliedIds, prioritiseSponsorship, roles }), [savedIds, interestedIds, appliedIds, prioritiseSponsorship, roles]);
  const catalogue = useMemo(() => catalogueFor(view, searched, filters, context), [view, searched, filters, context]);
  // "View all" from New for you shows New in the browse list — a temporary mode with its own way back.
  const temporary = view === "new";

  const filtering = activeFilterCount(filters) > 0;
  const narrowing = search.trim().length > 0 || filtering;
  // Browsing mode: the person moved from discovering to intentional browsing — presentation only.
  const newHidden = narrowing || temporary || view === "saved";

  // Progressive disclosure: 12 at first, +12 per "Show more" (appended — nothing above moves). Any
  // change to what the list shows starts again from the first batch.
  const resetKey = JSON.stringify([view, search.trim().toLowerCase(), filters]);
  const [paging, setPaging] = useState({ key: resetKey, limit: CATALOGUE_BATCH, revealFrom: 0 });
  if (paging.key !== resetKey) setPaging({ key: resetKey, limit: CATALOGUE_BATCH, revealFrom: 0 });
  const shown = catalogue.slice(0, paging.limit);
  const remaining = catalogue.length - shown.length;
  // Long-running roles (verified open, posted > 60 days ago) come last in the ordering; one quiet
  // divider introduces them where they begin.
  const firstLongRunning = shown.findIndex((o) => feedFreshness(o) === "long_running");

  // New for you fades back in when it returns after browsing mode — not on first render.
  const [newReturned, setNewReturned] = useState(false);
  const [wasHidden, setWasHidden] = useState(newHidden);
  if (wasHidden !== newHidden) {
    setWasHidden(newHidden);
    if (!newHidden) setNewReturned(true);
  }

  // Saved roles that a successful provider check found no longer published — kept with their history.
  const unlistedSaved = useMemo(() => {
    if (view !== "saved") return [];
    const inFeed = new Set(opportunities.map((o) => o.id));
    return Object.values(records).filter((r) => r.saved && r.listingStatus === "no_longer_listed" && !inFeed.has(r.opportunity.id));
  }, [records, opportunities, view]);

  const locations = useMemo(() => availableLocations(active), [active]);
  const counts = useMemo(() => facetCounts(searched), [searched]);
  const desktop = useMediaQuery(DESKTOP_QUERY);

  const selectedOpportunity = selected ? (opportunities.find((o) => o.id === selected.id) ?? null) : null;

  function dismiss(id: string) {
    setDismissedIds((prev) => new Set(prev).add(id));
    if (selected?.id === id) setSelected(null);
  }

  const markAnalyzed = useCallback(
    (id: string, summary: AnalyzedSummary, payload: OpportunityIntelligencePayload) => {
      setAnalyzedSummaries((prev) => {
        const next = new Map(prev);
        next.set(id, summary);
        return next;
      });
      // Opportunistic only — a no-op unless this opportunity is already saved/interested/applied.
      captureIntelligence(id, payload);
    },
    [captureIntelligence]
  );

  const bindFor = (surface: DiscoverySurface): ItemBindings => ({
    isSelected: (id) => selected?.id === id && selected.surface === surface,
    isSaved,
    statusOf: getStatus,
    isDeemphasized: (id) => analyzedSummaries.get(id)?.notRelevant ?? false,
    open: (o) => setSelected({ id: o.id, surface }),
    toggleSave: (o) => toggleSaved(o),
  });
  const allBindings = bindFor("all");

  function changeView(next: CatalogueView) {
    setView(next);
    setViewChanged(true);
  }

  /** New for you's "View all": show New in the browse list, bring it to the top and focus its heading. */
  function viewAllNew() {
    changeView("new");
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // New for you steps aside in this mode, so Browse moves up — scroll once it has.
    requestAnimationFrame(() => {
      browseRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      browseHeadingRef.current?.focus({ preventScroll: true });
    });
  }

  function clearQuery() {
    setSearch("");
    setFilters((f) => clearFilters(f));
  }

  const totalFailed = failedProviders.length > 0;
  const noResultsAtAll = opportunities.length === 0;
  const filtersShown = filtersOpen && !noResultsAtAll;
  const filtersPresence = usePresence(filtersShown);
  const filtersRef = useRef<HTMLElement>(null);
  useLayerFocus(filtersRef, filtersShown, { trap: !desktop });
  useEscapeLayer(filtersShown, () => setFiltersOpen(false));

  const failureNotice = totalFailed ? (
    <span>
      {failedProviders.map((f) => f.provider).join(", ")} couldn&apos;t be reached
      {opportunities.length > 0 ? " — showing what did come back." : "."}
    </span>
  ) : null;

  function listEmpty() {
    if (narrowing) {
      return (
        <div className="py-10">
          <p className="text-heading text-ink">No opportunities found</p>
          <p className="mt-1 text-meta text-ink-secondary">Try changing your search or filters.</p>
          <button
            type="button"
            onClick={clearQuery}
            className="-ml-2 mt-3 inline-flex h-8 items-center rounded-control px-2 text-meta font-medium text-accent-strong motion-interactive motion-press hover:bg-accent-soft cursor-pointer"
          >
            Clear search and filters
          </button>
        </div>
      );
    }
    const message: Record<CatalogueView, string> = {
      all: "No active roles right now.",
      new: "Nothing new this week.",
      saved: "No saved roles yet. Use the bookmark on any role to keep it here.",
    };
    return <p className="py-8 text-meta text-ink-secondary">{message[view]}</p>;
  }

  return (
    // Page | Filters panel. The page and the panel each scroll on their own.
    <div className="md:flex md:h-full">
      <section className="min-w-0 flex-1 md:h-full md:overflow-y-auto scroll-area">
        <div className="mx-auto w-full max-w-[1240px] px-5 pb-12 md:px-8">
          <FeedHeader
            subtitle={noResultsAtAll ? (totalFailed ? "Aora couldn't reach its job source just now." : "No roles matched your search brief this time.") : "Roles matching your search brief"}
            updated={noResultsAtAll ? null : formatCheckedAt(fetchedAt).replace(/^Checked/, "Updated")}
            notices={
              notices || failureNotice ? (
                <>
                  {notices}
                  {failureNotice}
                </>
              ) : null
            }
          />

          {noResultsAtAll ? (
            <div className="mt-8">
              {totalFailed ? (
                <EmptyState illustration={<ConnectionIllustration />} title="Aora couldn't reach the job boards just now">
                  This is usually temporary — try again in a moment.
                </EmptyState>
              ) : (
                <EmptyState
                  illustration={<SearchIllustration />}
                  title="No opportunities were found for your current search brief"
                  action={
                    <Link href="/profile" className="text-meta font-medium text-accent-strong underline-offset-4 hover:underline">
                      Update your search brief
                    </Link>
                  }
                >
                  Try adding or broadening the roles you search for.
                </EmptyState>
              )}
            </div>
          ) : (
            <>
              {!newHidden && <NewForYou roles={newForYou} bind={bindFor("new")} onViewAll={viewAllNew} className={newReturned ? "motion-content-in" : ""} />}

              {/* Browse opportunities — search, filters and sort; then the collection (All / Saved).
                  min-height: a short result set never shrinks the page out from under the toolbar. */}
              <section ref={browseRef} aria-labelledby="browse-opportunities" className={`@container scroll-mt-4 md:min-h-[calc(100dvh-4rem)] ${newHidden ? "mt-10" : "mt-14"}`}>
                <div className="flex min-h-8 flex-wrap items-center justify-between gap-x-4 gap-y-1">
                  <h2 id="browse-opportunities" ref={browseHeadingRef} tabIndex={-1} className="flex items-baseline gap-2.5 text-section text-ink focus:outline-none">
                    {temporary && <span aria-hidden="true" className="h-2 w-2 shrink-0 translate-y-[-2px] self-center rounded-[2px] bg-opp-new-accent" />}
                    {temporary ? "New for you" : "Browse opportunities"}
                  </h2>
                  {temporary && (
                    <button
                      type="button"
                      onClick={() => changeView("all")}
                      className="group -mr-2 inline-flex h-8 items-center gap-1.5 rounded-control px-2.5 text-meta font-medium text-ink-secondary motion-interactive motion-press hover:bg-wash hover:text-ink cursor-pointer"
                    >
                      Show all opportunities
                      <X aria-hidden="true" size={14} strokeWidth={1.75} className="text-ink-tertiary group-hover:text-ink" />
                    </button>
                  )}
                </div>

                {/* Search · Filters · Sort — laid out on the browse area's OWN width (container query), so a
                    docked Filters panel narrowing the page reflows the row instead of crushing it: below
                    640px of available width the search takes its own row and Filters + Sort sit under it. */}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <div className="basis-full @min-[640px]:basis-[60%]">
                    <CatalogueSearch value={search} onChange={setSearch} inputRef={searchRef} />
                  </div>
                  <FiltersButton filters={filters} open={filtersOpen} onToggle={() => setFiltersOpen((v) => !v)} />
                  <SortSelect filters={filters} onChange={setFilters} />
                </div>

                {/* Applied filters — only while some are applied and the panel is closed (the panel shows them while open). */}
                {filtering && !filtersShown && (
                  <div className="mt-3">
                    <FilterTokens filters={filters} onChange={setFilters} />
                  </div>
                )}

                {/* The collection: All / Saved (not a filter). A result count only once the person has narrowed the list. */}
                <div className="mt-4 flex items-end justify-between gap-4">
                  {temporary ? (
                    <span />
                  ) : (
                    <UnderlineTabs
                      active={view === "saved" ? "saved" : "all"}
                      onChange={(id) => changeView(id)}
                      tabs={[
                        { id: "all", label: "All" },
                        { id: "saved", label: "Saved" },
                      ]}
                    />
                  )}
                  <p aria-live="polite" className="pb-2.5 text-meta text-ink-tertiary tabular-nums">
                    {narrowing && (
                      <>
                        {catalogue.length} {catalogue.length === 1 ? "result" : "results"}
                      </>
                    )}
                  </p>
                </div>

                <div key={view} className={`mt-3 ${viewChanged ? "motion-content-in" : ""}`}>
                  {catalogue.length === 0 && unlistedSaved.length === 0
                    ? listEmpty()
                    : shown.map((o, i) => (
                        <Fragment key={o.id}>
                          {i === firstLongRunning && (
                            <p className={`pb-1 text-label text-ink-tertiary ${i === 0 ? "pt-2" : "pt-8"}`}>
                              <span className="font-semibold uppercase tracking-[0.08em] text-ink-secondary">Older, still open</span>
                              <span className="mx-1.5">·</span>Verified on employer job boards, but posted more than 60 days ago.
                            </p>
                          )}
                          <CatalogueRow
                            opportunity={o}
                            selected={allBindings.isSelected(o.id)}
                            saved={isSaved(o.id)}
                            status={getStatus(o.id)}
                            deemphasized={allBindings.isDeemphasized(o.id)}
                            entering={paging.revealFrom > 0 && i >= paging.revealFrom}
                            onOpen={() => allBindings.open(o)}
                            onToggleSave={() => toggleSaved(o)}
                          />
                        </Fragment>
                      ))}

                  {unlistedSaved.length > 0 && (
                    <>
                      <p className="pb-1 pt-8 text-label font-semibold uppercase tracking-[0.08em] text-ink-secondary">No longer listed ({unlistedSaved.length})</p>
                      {unlistedSaved.map((r) => (
                        <UnlistedRecordRow key={r.opportunity.id} record={r} />
                      ))}
                    </>
                  )}
                </div>

                {/* Part of the list, not a primary button: one quiet line under the last row. */}
                {remaining > 0 && (
                  <div className="mt-1 flex items-center gap-3 border-t border-hairline-strong pt-3">
                    <button
                      type="button"
                      onClick={() => setPaging((p) => ({ ...p, revealFrom: p.limit, limit: p.limit + CATALOGUE_BATCH }))}
                      className="group -ml-2 inline-flex h-8 items-center gap-1.5 rounded-control px-2 text-meta font-medium text-ink motion-interactive motion-press hover:bg-wash cursor-pointer"
                    >
                      Show {Math.min(CATALOGUE_BATCH, remaining)} more roles
                      <ChevronDown aria-hidden="true" size={14} strokeWidth={1.75} className="text-ink-tertiary transition-transform duration-(--motion-fast) ease-standard group-hover:translate-y-0.5 motion-reduce:transition-none" />
                    </button>
                    <span className="text-label text-ink-tertiary tabular-nums">{remaining} remaining</span>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </section>

      {/* A tool panel (Stage 46C): resolves in from 16px (24px on phones) and leaves faster; on desktop
          it is a column beside the page, on phones an overlay sheet with a backdrop. */}
      {filtersPresence.mounted && (
        <>
          <div aria-hidden="true" onClick={() => setFiltersOpen(false)} data-state={filtersPresence.dataState} className="motion-scrim fixed inset-0 z-30 bg-scrim lg:hidden" />
          <aside
            ref={filtersRef}
            aria-label="Filters"
            tabIndex={-1}
            inert={!filtersPresence.interactive}
            data-state={filtersPresence.dataState}
            className="motion-panel fixed inset-y-0 right-0 z-40 w-full max-w-[360px] border-l border-border bg-paper-raised shadow-overlay lg:static lg:z-auto lg:h-full lg:w-[320px] lg:max-w-none lg:shrink-0 lg:shadow-none focus:outline-none"
          >
            <FilterPanel filters={filters} onChange={setFilters} locations={locations} counts={counts} resultCount={catalogue.length} onClose={() => setFiltersOpen(false)} />
          </aside>
        </>
      )}

      {/* Fixed-overlay sheet — always mounted so it can own its own open/close transition. */}
      <OpportunityDrawer
        opportunity={selectedOpportunity}
        saved={selectedOpportunity ? isSaved(selectedOpportunity.id) : false}
        status={selectedOpportunity ? getStatus(selectedOpportunity.id) : "none"}
        onClose={() => setSelected(null)}
        onToggleSave={() => selectedOpportunity && toggleSaved(selectedOpportunity)}
        onMarkInterested={(payload) => selectedOpportunity && markInterested(selectedOpportunity, payload)}
        onDismiss={() => selectedOpportunity && dismiss(selectedOpportunity.id)}
        onAnalyzed={markAnalyzed}
        checkedAt={fetchedAt}
      />
    </div>
  );
}
