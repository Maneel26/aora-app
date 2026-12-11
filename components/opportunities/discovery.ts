import { Opportunity } from "@/lib/types";
import { SearchPreferences } from "@/lib/profile-types";
import { isNewThisWeek } from "@/lib/jobs/freshness";
import { FilterContext, FilterState, applyFilters, orderOpportunities } from "./filters";

/**
 * Stage 47 — the discovery page's two layers, both views over the same active feed. No AI, no score.
 *
 *   New for you        isNewThisWeek (reliable publication date ≤ 7 days) — the existing "New" — minus
 *                      roles already applied to (not new to you any more; they stay in All, tagged).
 *   Browse             the whole active feed; search, filters and sort apply here only. Applied roles
 *                      stay listed (tagged, quieter) but sink within their freshness tier.
 *
 * Every New role also appears in All.
 */

/** "new" is a temporary catalogue mode reached from New for you's "View all"; All / Saved persist. */
export type CatalogueView = "all" | "saved" | "new";

/** Initial catalogue batch and each "Show more" step. */
export const CATALOGUE_BATCH = 12;
/** Most New cards rendered; CSS shows fewer at narrower widths (see DiscoverySections). */
export const NEW_PREVIEW = 4;

/**
 * `active` = the feed after Aora's existing exclusions (dismissed, sponsorship explicitly ruled out,
 * closed). Ordering reuses orderOpportunities (freshness tier → exact title match → sponsorship if
 * prioritised → newest → id) — no hidden relevance score.
 */
export function newForYou(
  active: Opportunity[],
  { brief, appliedIds = new Set<string>(), now = Date.now() }: { brief: Pick<SearchPreferences, "roles" | "sponsorship">; appliedIds?: Set<string>; now?: number }
): Opportunity[] {
  return orderOpportunities(
    active.filter((o) => isNewThisWeek(o.createdAt, now) && !appliedIds.has(o.id)),
    "newest",
    { prioritiseSponsorship: brief.sponsorship.prioritiseOffered, roles: brief.roles, now }
  );
}

/**
 * The catalogue for a view — the existing applyFilters, whose status dimension carries the view. The
 * New view ("View all N") matches New for you exactly, so it leaves out applied roles too.
 */
export function catalogueFor(view: CatalogueView, searched: Opportunity[], filters: FilterState, context: FilterContext): Opportunity[] {
  const list = applyFilters(searched, { ...filters, status: view }, context);
  return view === "new" ? list.filter((o) => !context.appliedIds.has(o.id)) : list;
}

/** Title + company, case-insensitive — the search Opportunities has always had. */
export function searchOpportunities(list: Opportunity[], query: string): Opportunity[] {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter((o) => `${o.title} ${o.company ?? ""}`.toLowerCase().includes(q));
}
