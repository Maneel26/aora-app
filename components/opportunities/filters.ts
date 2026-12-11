import { Opportunity, WorkArrangement } from "@/lib/types";
import { countryNameFromCode } from "@/lib/geography";
import { Freshness, freshnessOf, isNewThisWeek } from "@/lib/jobs/freshness";
import { titleMatchKind } from "@/lib/jobs/title-match";

export type PostedFilter = "24h" | "3d" | "7d" | "14d" | "30d" | "any";
export type StatusFilter = "all" | "new" | "saved" | "interested" | "applied";
export type SortOption = "newest" | "salary";
export type SalaryBand = "40-60" | "60-80" | "80-100" | "100+";

export interface FilterState {
  status: StatusFilter;
  posted: PostedFilter;
  /** Salary bands, OR'd together. A listing matches a band when its stated range overlaps it.
      Listings without a stated salary never match a band (absence is not a number). */
  salaryBands: SalaryBand[];
  /** Country codes (e.g. "gb") — matched against Opportunity.locationCountryCode, never against
      the free-text `location` display string. */
  locationCountries: string[];
  /** Place names (e.g. "London") — matched against Opportunity.locationLocality. */
  locationLocalities: string[];
  /** Only ever matched against a work arrangement the source actually stated — a listing with no
      stated arrangement (every Adzuna listing) never matches, and is never assumed On-site. */
  workTypes: WorkArrangement[];
  /** Company display names, exactly as the source gave them. */
  companies: string[];
  /** Quick control: only listings that explicitly offer UK sponsorship (sponsorshipStatus "confirmed"). */
  sponsorshipOffered: boolean;
  /** Quick control: only listings that state a salary. */
  salaryListed: boolean;
  sort: SortOption;
}

export const DEFAULT_FILTERS: FilterState = {
  status: "all",
  posted: "any",
  salaryBands: [],
  locationCountries: [],
  locationLocalities: [],
  workTypes: [],
  companies: [],
  sponsorshipOffered: false,
  salaryListed: false,
  sort: "newest",
};

export const POSTED_OPTIONS: { value: PostedFilter; label: string }[] = [
  { value: "any", label: "Any time" },
  { value: "24h", label: "Past 24 hours" },
  { value: "3d", label: "Past 3 days" },
  { value: "7d", label: "Past 7 days" },
  { value: "14d", label: "Past 14 days" },
  { value: "30d", label: "Past 30 days" },
];

/** Numbers only — each listing is compared in its own currency (the feed mixes GBP and EUR). */
export const SALARY_BANDS: { value: SalaryBand; label: string; min: number; max: number }[] = [
  { value: "40-60", label: "40k – 60k", min: 40_000, max: 60_000 },
  { value: "60-80", label: "60k – 80k", min: 60_000, max: 80_000 },
  { value: "80-100", label: "80k – 100k", min: 80_000, max: 100_000 },
  { value: "100+", label: "100k+", min: 100_000, max: Infinity },
];

export const WORK_TYPES: { value: WorkArrangement; label: string }[] = [
  { value: "Onsite", label: "On-site" },
  { value: "Hybrid", label: "Hybrid" },
  { value: "Remote", label: "Remote" },
];

const POSTED_WINDOW_MS: Record<Exclude<PostedFilter, "any">, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "3d": 3 * 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "14d": 14 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};


function withinWindow(createdAt: string | null, windowMs: number): boolean {
  if (!createdAt) return false;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return false;
  return Date.now() - date.getTime() <= windowMs;
}

export function salaryInBand(o: Pick<Opportunity, "salaryMin" | "salaryMax">, band: SalaryBand): boolean {
  const low = o.salaryMin ?? o.salaryMax;
  const high = o.salaryMax ?? o.salaryMin;
  if (low == null || high == null) return false;
  const b = SALARY_BANDS.find((s) => s.value === band)!;
  return high >= b.min && low < b.max;
}

export interface FilterContext {
  savedIds: Set<string>;
  interestedIds: Set<string>;
  appliedIds: Set<string>;
  /** Search Brief "Prioritise roles that offer sponsorship" — a ranking signal only. */
  prioritiseSponsorship?: boolean;
  /** Search Brief roles — exact title matches rank before upward-adjacent seniority (Lead/Staff/Principal). */
  roles?: string[];
  now?: number;
}

/** Feed items are, by definition, present in the latest successful fetch. */
export function feedFreshness(o: Opportunity, now = Date.now()): Freshness {
  return freshnessOf({ publishedAt: o.createdAt, applicationDeadline: o.applicationDeadline, listed: true }, now);
}

// Freshness tiers lead the ordering, so sponsorship can lift a role within its tier but never put a
// long-running evergreen role above a substantially newer one. Undated (Lever) open roles sit after
// dated open ones — present, but with no date to vouch for recency.
function tierRank(o: Opportunity, now: number): number {
  const f = feedFreshness(o, now);
  if (f === "fresh") return 0;
  if (f === "open") return o.createdAt ? 1 : 2;
  if (f === "long_running") return 3;
  return 4;
}

/**
 * Deterministic ordering, no score: freshness tier → roles you haven't applied to before ones you
 * have (applied roles stay listed, but sink within their tier) → exact role match before upward-
 * adjacent seniority → (if prioritised) explicit UK sponsorship offer → the chosen sort (newest date,
 * or highest stated salary then newest) → a stable id tie-break.
 */
export function orderOpportunities(
  list: Opportunity[],
  sort: SortOption,
  { prioritiseSponsorship = false, now = Date.now(), roles = [], appliedIds }: { prioritiseSponsorship?: boolean; now?: number; roles?: string[]; appliedIds?: Set<string> } = {}
): Opportunity[] {
  const adjacent = (o: Opportunity) => (roles.length > 0 && titleMatchKind(o.title, roles) === "adjacent" ? 1 : 0);
  const time = (o: Opportunity) => (o.createdAt ? new Date(o.createdAt).getTime() || 0 : 0);
  return [...list].sort((a, b) => {
    const tier = tierRank(a, now) - tierRank(b, now);
    if (tier !== 0) return tier;
    // Within a tier (so the "Older, still open" divider stays true), applied roles come last.
    const applied = Number(appliedIds?.has(a.id) ?? false) - Number(appliedIds?.has(b.id) ?? false);
    if (applied !== 0) return applied;
    const match = adjacent(a) - adjacent(b);
    if (match !== 0) return match;
    if (prioritiseSponsorship) {
      const sa = a.sponsorshipStatus === "confirmed" ? 0 : 1;
      const sb = b.sponsorshipStatus === "confirmed" ? 0 : 1;
      if (sa !== sb) return sa - sb;
    }
    if (sort === "salary") {
      const aVal = a.salaryMax ?? a.salaryMin ?? -Infinity;
      const bVal = b.salaryMax ?? b.salaryMin ?? -Infinity;
      if (aVal !== bVal) return bVal - aVal;
    }
    const byDate = time(b) - time(a);
    if (byDate !== 0) return byDate;
    return a.id.localeCompare(b.id);
  });
}

/**
 * Every predicate reads only real Opportunity fields or real client state — never an inferred one.
 * Within a dimension, selections are OR'd (UK or Berlin); across dimensions, AND'd. Location is
 * matched against the structured country/locality fields, never Adzuna's inconsistent display label
 * (which often omits the country entirely — "Swindon, Wiltshire").
 */
export function applyFilters(opportunities: Opportunity[], filters: FilterState, context: FilterContext): Opportunity[] {
  const filtered = opportunities.filter((o) => {
    if (filters.status === "saved" && !context.savedIds.has(o.id)) return false;
    if (filters.status === "interested" && !context.interestedIds.has(o.id)) return false;
    if (filters.status === "applied" && !context.appliedIds.has(o.id)) return false;
    if (filters.status === "new" && !isNewThisWeek(o.createdAt, context.now)) return false;

    if (filters.posted !== "any" && !withinWindow(o.createdAt, POSTED_WINDOW_MS[filters.posted])) return false;

    if (filters.salaryBands.length > 0 && !filters.salaryBands.some((band) => salaryInBand(o, band))) return false;

    const hasLocationFilter = filters.locationCountries.length > 0 || filters.locationLocalities.length > 0;
    if (hasLocationFilter) {
      const matchesCountry = o.locationCountryCode != null && filters.locationCountries.includes(o.locationCountryCode);
      const matchesLocality = o.locationLocality != null && filters.locationLocalities.includes(o.locationLocality);
      if (!matchesCountry && !matchesLocality) return false;
    }

    if (filters.workTypes.length > 0 && (o.workArrangement == null || !filters.workTypes.includes(o.workArrangement))) return false;

    if (filters.companies.length > 0 && (o.company == null || !filters.companies.includes(o.company))) return false;

    if (filters.sponsorshipOffered && o.sponsorshipStatus !== "confirmed") return false;
    if (filters.salaryListed && o.salaryMin == null && o.salaryMax == null) return false;

    return true;
  });

  return orderOpportunities(filtered, filters.sort, { prioritiseSponsorship: context.prioritiseSponsorship, now: context.now, roles: context.roles, appliedIds: context.appliedIds });
}

export interface AvailableLocations {
  /** Distinct countries actually present in the current fetch, code + display name. */
  countries: { code: string; name: string }[];
  /** Distinct localities actually present in the current fetch. */
  localities: string[];
}

/** Derived from the real, structured geography on the opportunities actually fetched — never a
    curated/guessed list, and never derived from the free-text `location` display string. */
export function availableLocations(opportunities: Opportunity[]): AvailableLocations {
  const countryCodes = new Set<string>();
  const localities = new Set<string>();

  for (const o of opportunities) {
    if (o.locationCountryCode) countryCodes.add(o.locationCountryCode);
    if (o.locationLocality) localities.add(o.locationLocality);
  }

  const countries = [...countryCodes].map((code) => ({ code, name: countryNameFromCode(code) })).sort((a, b) => a.name.localeCompare(b.name));

  return { countries, localities: [...localities].sort((a, b) => a.localeCompare(b)) };
}

export interface FacetCounts {
  countries: Record<string, number>;
  localities: Record<string, number>;
  salaryBands: Record<SalaryBand, number>;
  workTypes: Record<WorkArrangement, number>;
  /** Companies with how many listings each, most listings first. */
  companies: { name: string; count: number }[];
  /** Listings that explicitly offer UK sponsorship / that state a salary. */
  sponsorshipOffered: number;
  salaryListed: number;
}

/** How many listings in `opportunities` carry each filter value — counts, not predictions. */
export function facetCounts(opportunities: Opportunity[]): FacetCounts {
  const countries: Record<string, number> = {};
  const localities: Record<string, number> = {};
  const salaryBands = { "40-60": 0, "60-80": 0, "80-100": 0, "100+": 0 } as Record<SalaryBand, number>;
  const workTypes = { Onsite: 0, Hybrid: 0, Remote: 0 } as Record<WorkArrangement, number>;
  const companyCounts = new Map<string, number>();
  let sponsorshipOffered = 0;
  let salaryListed = 0;

  for (const o of opportunities) {
    if (o.locationCountryCode) countries[o.locationCountryCode] = (countries[o.locationCountryCode] ?? 0) + 1;
    if (o.locationLocality) localities[o.locationLocality] = (localities[o.locationLocality] ?? 0) + 1;
    for (const band of SALARY_BANDS) if (salaryInBand(o, band.value)) salaryBands[band.value] += 1;
    if (o.workArrangement) workTypes[o.workArrangement] += 1;
    if (o.company) companyCounts.set(o.company, (companyCounts.get(o.company) ?? 0) + 1);
    if (o.sponsorshipStatus === "confirmed") sponsorshipOffered += 1;
    if (o.salaryMin != null || o.salaryMax != null) salaryListed += 1;
  }

  const companies = [...companyCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));

  return { countries, localities, salaryBands, workTypes, companies, sponsorshipOffered, salaryListed };
}

/** Number of filter dimensions currently narrowing results (status tabs and sort aren't filters). */
export function activeFilterCount(filters: FilterState): number {
  let count = 0;
  if (filters.posted !== "any") count++;
  if (filters.salaryBands.length > 0) count++;
  if (filters.locationCountries.length > 0 || filters.locationLocalities.length > 0) count++;
  if (filters.workTypes.length > 0) count++;
  if (filters.companies.length > 0) count++;
  if (filters.sponsorshipOffered) count++;
  if (filters.salaryListed) count++;
  return count;
}

export function clearFilters(filters: FilterState): FilterState {
  return { ...DEFAULT_FILTERS, status: filters.status, sort: filters.sort };
}

/**
 * One removable token per APPLIED filter value (shown under the toolbar only while filters exist and
 * the panel is closed). Labels use the panel's words. `removeFrom` is applied to the latest state (a
 * functional update), never to a snapshot taken when the token rendered.
 */
export interface FilterToken {
  key: string;
  label: string;
  removeFrom: (filters: FilterState) => FilterState;
}

export function activeFilterTokens(filters: FilterState): FilterToken[] {
  const tokens: FilterToken[] = [];
  for (const code of filters.locationCountries)
    tokens.push({ key: `c-${code}`, label: countryNameFromCode(code), removeFrom: (f) => ({ ...f, locationCountries: f.locationCountries.filter((c) => c !== code) }) });
  for (const place of filters.locationLocalities)
    tokens.push({ key: `l-${place}`, label: place, removeFrom: (f) => ({ ...f, locationLocalities: f.locationLocalities.filter((p) => p !== place) }) });
  for (const band of filters.salaryBands)
    tokens.push({ key: `s-${band}`, label: SALARY_BANDS.find((b) => b.value === band)?.label ?? band, removeFrom: (f) => ({ ...f, salaryBands: f.salaryBands.filter((b) => b !== band) }) });
  if (filters.salaryListed) tokens.push({ key: "salary-listed", label: "Salary stated", removeFrom: (f) => ({ ...f, salaryListed: false }) });
  for (const wt of filters.workTypes)
    tokens.push({ key: `w-${wt}`, label: WORK_TYPES.find((w) => w.value === wt)?.label ?? wt, removeFrom: (f) => ({ ...f, workTypes: f.workTypes.filter((w) => w !== wt) }) });
  if (filters.sponsorshipOffered) tokens.push({ key: "sponsorship", label: "Sponsorship offered", removeFrom: (f) => ({ ...f, sponsorshipOffered: false }) });
  if (filters.posted !== "any")
    tokens.push({ key: "posted", label: POSTED_OPTIONS.find((o) => o.value === filters.posted)?.label ?? filters.posted, removeFrom: (f) => ({ ...f, posted: "any" }) });
  for (const company of filters.companies)
    tokens.push({ key: `co-${company}`, label: company, removeFrom: (f) => ({ ...f, companies: f.companies.filter((c) => c !== company) }) });
  return tokens;
}
