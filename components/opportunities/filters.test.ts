import { test } from "node:test";
import assert from "node:assert/strict";
import { Opportunity } from "@/lib/types";
import { applyFilters, availableLocations, DEFAULT_FILTERS, facetCounts, FilterState, salaryInBand } from "./filters";

let nextId = 0;
function makeOpportunity(overrides: Partial<Opportunity>): Opportunity {
  nextId += 1;
  return {
    id: `test:${nextId}`,
    source: "adzuna",
    sourceJobId: String(nextId),
    title: "Product Designer",
    company: "Test Co",
    location: null,
    locationCountryCode: null,
    locationLocality: null,
    description: null,
    descriptionType: null,
    salaryMin: null,
    salaryMax: null,
    currency: null,
    salaryIsEstimate: false,
    workArrangement: null,
    createdAt: null,
    originalUrl: null,
    applicationUrl: null,
    sponsorshipStatus: "not_stated",
    ...overrides,
  };
}

// Mirrors the real bug report: Adzuna listings whose display label never mentions the country at
// all ("Swindon, Wiltshire") alongside ones that do ("Belfast, Northern Ireland"), plus a Germany
// listing, so country-level filtering is genuinely exercised against inconsistent display text.
const london = makeOpportunity({ title: "London role", location: "London, UK", locationCountryCode: "gb", locationLocality: "London" });
const manchester = makeOpportunity({
  title: "Manchester role",
  location: "Manchester, UK",
  locationCountryCode: "gb",
  locationLocality: "Manchester",
});
const swindon = makeOpportunity({
  title: "Swindon role — no country in the display label at all",
  location: "Swindon, Wiltshire",
  locationCountryCode: "gb",
  locationLocality: "Swindon",
});
const belfast = makeOpportunity({
  title: "Belfast role",
  location: "Belfast, Northern Ireland",
  locationCountryCode: "gb",
  locationLocality: "Belfast",
});
const berlin = makeOpportunity({
  title: "Berlin role",
  location: "Berlin, Deutschland",
  locationCountryCode: "de",
  locationLocality: "Berlin",
  salaryMin: 60000,
  salaryMax: 65000,
  currency: "EUR",
});
const countryOnlyGermany = makeOpportunity({
  title: "Germany-wide role",
  location: "Deutschland",
  locationCountryCode: "de",
  locationLocality: null,
});

const all = [london, manchester, swindon, belfast, berlin, countryOnlyGermany];
const context = { savedIds: new Set<string>(), interestedIds: new Set<string>(), appliedIds: new Set<string>() };

function withLocation(overrides: Partial<FilterState>): FilterState {
  return { ...DEFAULT_FILTERS, ...overrides };
}

test("selecting a country includes every listing in it, regardless of display-label format", () => {
  const result = applyFilters(all, withLocation({ locationCountries: ["gb"] }), context);
  const titles = result.map((o) => o.title);
  assert.ok(titles.includes(london.title));
  assert.ok(titles.includes(manchester.title));
  // The actual reported bug: this listing's display label never says "UK" anywhere in it.
  assert.ok(titles.includes(swindon.title), "Swindon (no country in its display label) must still match a UK country filter");
  assert.ok(titles.includes(belfast.title));
  assert.equal(titles.includes(berlin.title), false);
});

test("selecting a locality matches only that place, not other cities in the same country", () => {
  const result = applyFilters(all, withLocation({ locationLocalities: ["London"] }), context);
  assert.deepEqual(
    result.map((o) => o.title),
    [london.title]
  );
});

test("a country-only listing (no locality known) is included by its country but not by any locality filter", () => {
  const byCountry = applyFilters(all, withLocation({ locationCountries: ["de"] }), context);
  assert.ok(byCountry.some((o) => o.title === countryOnlyGermany.title));

  const byLocality = applyFilters(all, withLocation({ locationLocalities: ["Berlin"] }), context);
  assert.equal(
    byLocality.some((o) => o.title === countryOnlyGermany.title),
    false
  );
});

test("country and locality selections combine with OR within the location dimension", () => {
  // "United Kingdom" + "Berlin": all UK listings, plus Berlin — not Germany-wide, not other German cities.
  const result = applyFilters(all, withLocation({ locationCountries: ["gb"], locationLocalities: ["Berlin"] }), context);
  const titles = result.map((o) => o.title).sort();
  assert.deepEqual(titles, [belfast.title, berlin.title, london.title, manchester.title, swindon.title].sort());
});

test("location combines with other filters using AND, not OR", () => {
  // UK country filter AND a salary band no UK fixture meets (none have salary set) — must be empty,
  // proving this isn't silently falling back to an OR across dimensions.
  const result = applyFilters(all, withLocation({ locationCountries: ["gb"], salaryBands: ["60-80"] }), context);
  assert.deepEqual(result, []);

  // Berlin does have a salary in the band, but isn't in the UK filter — still excluded.
  const result2 = applyFilters(all, withLocation({ locationCountries: ["gb"], salaryBands: ["60-80"], locationLocalities: [] }), context);
  assert.equal(result2.some((o) => o.title === berlin.title), false);
});

test("clearing the location filter returns the full discovered set", () => {
  const filtered = applyFilters(all, withLocation({ locationCountries: ["gb"] }), context);
  assert.ok(filtered.length < all.length);
  const cleared = applyFilters(all, DEFAULT_FILTERS, context);
  assert.equal(cleared.length, all.length);
});

test("availableLocations lists real distinct countries and localities present in the fetch, not a guessed list", () => {
  const result = availableLocations(all);
  assert.deepEqual(
    result.countries.map((c) => c.code).sort(),
    ["de", "gb"]
  );
  assert.deepEqual(
    result.countries.find((c) => c.code === "gb")?.name,
    "United Kingdom"
  );
  assert.deepEqual(result.localities.sort(), ["Belfast", "Berlin", "London", "Manchester", "Swindon"]);
});


test("salary bands match on range overlap; listings without a stated salary never match", () => {
  assert.equal(salaryInBand({ salaryMin: 60000, salaryMax: 65000 }, "60-80"), true);
  assert.equal(salaryInBand({ salaryMin: 55000, salaryMax: 65000 }, "40-60"), true);
  assert.equal(salaryInBand({ salaryMin: 110000, salaryMax: 150000 }, "100+"), true);
  assert.equal(salaryInBand({ salaryMin: 110000, salaryMax: 150000 }, "80-100"), false);
  assert.equal(salaryInBand({ salaryMin: 85000, salaryMax: null }, "80-100"), true);
  assert.equal(salaryInBand({ salaryMin: null, salaryMax: null }, "40-60"), false);
  const result = applyFilters(all, withLocation({ salaryBands: ["60-80"] }), context);
  assert.deepEqual(result.map((o) => o.title), [berlin.title]);
});

test("work type only matches a stated arrangement — unknown is never assumed", () => {
  const hybrid = makeOpportunity({ title: "Hybrid role", workArrangement: "Hybrid" });
  const unknown = makeOpportunity({ title: "Unknown arrangement" });
  const result = applyFilters([hybrid, unknown], withLocation({ workTypes: ["Hybrid", "Onsite"] }), context);
  assert.deepEqual(result.map((o) => o.title), ["Hybrid role"]);
});

test("company filter matches exact company names", () => {
  const a = makeOpportunity({ title: "A", company: "Monzo" });
  const b = makeOpportunity({ title: "B", company: "Deliveroo" });
  assert.deepEqual(applyFilters([a, b], withLocation({ companies: ["Monzo"] }), context).map((o) => o.title), ["A"]);
});

test("Interested and Applied are separate status tabs", () => {
  const i = makeOpportunity({ title: "Interested one" });
  const ap = makeOpportunity({ title: "Applied one" });
  const ctx = { savedIds: new Set<string>(), interestedIds: new Set([i.id]), appliedIds: new Set([ap.id]) };
  assert.deepEqual(applyFilters([i, ap], withLocation({ status: "interested" }), ctx).map((o) => o.title), ["Interested one"]);
  assert.deepEqual(applyFilters([i, ap], withLocation({ status: "applied" }), ctx).map((o) => o.title), ["Applied one"]);
});

test("facet counts are literal counts of listings carrying each value", () => {
  const counts = facetCounts(all);
  assert.equal(counts.countries.gb, 4);
  assert.equal(counts.countries.de, 2);
  assert.equal(counts.localities.Berlin, 1);
  assert.equal(counts.salaryBands["60-80"], 1);
  assert.equal(counts.workTypes.Hybrid, 0);
});

test("ordering: freshness tier first; sponsorship lifts within a tier, never an evergreen role above newer ones", async () => {
  const { orderOpportunities } = await import("./filters");
  const now = new Date("2026-09-29T12:00:00Z").getTime();
  const at = (days: number) => new Date(now - days * 86_400_000).toISOString();
  const make = (id: string, createdAt: string | null, sponsorshipStatus: "confirmed" | "not_stated" = "not_stated") => makeOpportunity({ id, createdAt, sponsorshipStatus });
  const evergreen = make("gh:monzo:old", "2025-04-04T11:37:24-04:00", "confirmed");
  const fresh = make("gh:a:fresh", at(3));
  const openSponsor = make("gh:b:open-sponsor", at(50), "confirmed");
  const openNewer = make("gh:c:open", at(20));
  const undated = make("lever:p:undated", null);

  const on = orderOpportunities([evergreen, undated, openNewer, openSponsor, fresh], "newest", { prioritiseSponsorship: true, now }).map((o) => o.id);
  assert.deepEqual(on, ["gh:a:fresh", "gh:b:open-sponsor", "gh:c:open", "lever:p:undated", "gh:monzo:old"]);

  const off = orderOpportunities([evergreen, undated, openNewer, openSponsor, fresh], "newest", { prioritiseSponsorship: false, now }).map((o) => o.id);
  assert.deepEqual(off, ["gh:a:fresh", "gh:c:open", "gh:b:open-sponsor", "lever:p:undated", "gh:monzo:old"]);
});

test("New = reliable publication date within 7 days; undated is never New", async () => {
  const { applyFilters } = await import("./filters");
  const at = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
  const list = [makeOpportunity({ id: "a", createdAt: at(6) }), makeOpportunity({ id: "b", createdAt: at(9) }), makeOpportunity({ id: "c", createdAt: null })];
  const out = applyFilters(list, { ...DEFAULT_FILTERS, status: "new" }, context).map((o) => o.id);
  assert.deepEqual(out, ["a"]);
});

test("ordering: exact role matches before adjacent seniority within a freshness tier", async () => {
  const { orderOpportunities } = await import("./filters");
  const now = new Date("2026-09-29T12:00:00Z").getTime();
  const at = (days: number) => new Date(now - days * 86_400_000).toISOString();
  const lead = makeOpportunity({ id: "lead", title: "Lead Product Designer", createdAt: at(2) });
  const exact = makeOpportunity({ id: "exact", title: "Senior Product Designer", createdAt: at(5) });
  const olderExact = makeOpportunity({ id: "older-exact", title: "Product Designer", createdAt: at(30) });
  const out = orderOpportunities([olderExact, lead, exact], "newest", { now, roles: ["Product Designer", "Senior Product Designer"] }).map((o) => o.id);
  // Both fresh (≤14d): exact first. The 30-day exact role is in a later tier, so stays after the fresh lead role.
  assert.deepEqual(out, ["exact", "lead", "older-exact"]);
});

test("Filters button count = applied filter dimensions (everything now lives in the panel)", async () => {
  const { activeFilterCount, DEFAULT_FILTERS } = await import("./filters");
  assert.equal(activeFilterCount(DEFAULT_FILTERS), 0);
  const f = { ...DEFAULT_FILTERS, workTypes: ["Remote" as const, "Hybrid" as const], sponsorshipOffered: true, salaryListed: true, locationLocalities: ["London", "Leeds"] };
  // Work arrangement (one dimension, two values), sponsorship, salary stated, location.
  assert.equal(activeFilterCount(f), 4);
});

test("one removable token per applied value; each removes only its own value, from the latest state", async () => {
  const { activeFilterTokens, DEFAULT_FILTERS } = await import("./filters");
  assert.deepEqual(activeFilterTokens(DEFAULT_FILTERS), []);
  const f = { ...DEFAULT_FILTERS, locationLocalities: ["London"], salaryBands: ["60-80" as const], salaryListed: true, workTypes: ["Hybrid" as const], sponsorshipOffered: true, posted: "7d" as const, companies: ["Monzo"] };
  const tokens = activeFilterTokens(f);
  assert.deepEqual(tokens.map((t) => t.label), ["London", "60k – 80k", "Salary stated", "Hybrid", "Sponsorship offered", "Past 7 days", "Monzo"]);
  for (const token of tokens) {
    const after = activeFilterTokens(token.removeFrom(f)).map((t) => t.key);
    assert.deepEqual(after, tokens.map((t) => t.key).filter((k) => k !== token.key));
  }
  // Applied to the latest state: a filter changed after the token rendered is kept.
  const london = tokens[0];
  const latest = { ...f, companies: ["Monzo", "Wise"] };
  assert.deepEqual(london.removeFrom(latest).companies, ["Monzo", "Wise"]);
});

test("Clear resets every filter but keeps the view and sort", async () => {
  const { clearFilters, activeFilterCount, DEFAULT_FILTERS } = await import("./filters");
  const busy = { ...DEFAULT_FILTERS, status: "saved" as const, sort: "salary" as const, workTypes: ["Hybrid" as const], sponsorshipOffered: true, locationLocalities: ["London"] };
  const cleared = clearFilters(busy);
  assert.equal(activeFilterCount(cleared), 0);
  assert.equal(cleared.status, "saved");
  assert.equal(cleared.sort, "salary");
});
