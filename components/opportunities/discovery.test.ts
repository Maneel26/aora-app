import { test } from "node:test";
import assert from "node:assert/strict";
import { Opportunity } from "@/lib/types";
import { SearchPreferences } from "@/lib/profile-types";
import { isNewThisWeek } from "@/lib/jobs/freshness";
import { formatSalaryCompact } from "@/lib/format";
import { DEFAULT_FILTERS, FilterContext } from "./filters";
import { catalogueFor, newForYou, searchOpportunities } from "./discovery";
import { listingSignals } from "./ListingSignals";
import { ageCaps, monogram, placeLine } from "./DiscoveryItems";

const NOW = Date.UTC(2026, 9, 1, 12);
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();

let nextId = 0;
function role(overrides: Partial<Opportunity>): Opportunity {
  nextId += 1;
  return {
    id: `t:${nextId}`,
    source: "greenhouse",
    sourceJobId: String(nextId),
    title: "Product Designer",
    company: `Co ${nextId}`,
    location: "London",
    locationCountryCode: "gb",
    locationLocality: "London",
    description: null,
    descriptionType: "full",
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

const brief = (over: Partial<SearchPreferences> = {}): SearchPreferences => ({
  roles: ["Product Designer"],
  workArrangements: [],
  salary: { minimum: null, notImportant: false },
  sponsorship: { prioritiseOffered: false },
  interestedThemes: [],
  ...over,
});

const new2 = role({ title: "Product Designer", createdAt: daysAgo(2) });
const new6 = role({ title: "Senior Product Designer", createdAt: daysAgo(6) });
const open12 = role({ title: "Product Designer", createdAt: daysAgo(12), workArrangement: "Hybrid" });
const open40 = role({ title: "Product Designer", createdAt: daysAgo(40), workArrangement: "Onsite" });
const undated = role({ title: "Product Designer", source: "lever", createdAt: null });
const evergreen = role({ title: "Product Designer", createdAt: daysAgo(400) });
const paid = role({ title: "Product Designer", createdAt: daysAgo(20), salaryMin: 40_000, salaryMax: 50_000, currency: "GBP" });
const feed = [new2, new6, open12, open40, undated, evergreen, paid];

const ids = (list: Opportunity[]) => list.map((o) => o.id).sort();
const context = (over: Partial<FilterContext> = {}): FilterContext => ({ savedIds: new Set(), interestedIds: new Set(), appliedIds: new Set(), roles: ["Product Designer"], now: NOW, ...over });

test("New for you uses the existing New definition (isNewThisWeek, ≤7 days, dated only)", () => {
  const list = newForYou(feed, { brief: brief(), now: NOW });
  assert.deepEqual(ids(list), ids(feed.filter((o) => isNewThisWeek(o.createdAt, NOW))));
  assert.deepEqual(ids(list), ids([new2, new6]));
  assert.ok(!list.includes(undated), "an undated role is never New");
});

test("Changing the Search Brief only re-orders New (exact role matches first) — membership is freshness", () => {
  const lead = role({ title: "Lead Product Designer", createdAt: daysAgo(2) });
  const exact = role({ title: "Product Designer", createdAt: daysAgo(6) });
  const list = [lead, exact, open12];
  // Brief "Product Designer": the exact match leads, even though the Lead role is newer.
  assert.deepEqual(newForYou(list, { brief: brief(), now: NOW }).map((o) => o.id), [exact.id, lead.id]);
  // Brief "Lead Product Designer": neither is adjacent any more, so plain newest-first.
  assert.deepEqual(newForYou(list, { brief: brief({ roles: ["Lead Product Designer"] }), now: NOW }).map((o) => o.id), [lead.id, exact.id]);
  // Same input, same output.
  assert.deepEqual(newForYou(list, { brief: brief(), now: NOW }), newForYou(list, { brief: brief(), now: NOW }));
});

test("Applied roles leave New for you (and its 'View all' view), but stay in All", () => {
  const appliedIds = new Set([new2.id]);
  assert.deepEqual(ids(newForYou(feed, { brief: brief(), appliedIds, now: NOW })), ids([new6]));
  assert.deepEqual(ids(catalogueFor("new", feed, DEFAULT_FILTERS, context({ appliedIds }))), ids([new6]));
  assert.ok(catalogueFor("all", feed, DEFAULT_FILTERS, context({ appliedIds })).includes(new2), "an applied role is still listed in All");
  // Interested is unchanged: still new to you until you've applied.
  assert.deepEqual(ids(newForYou(feed, { brief: brief(), now: NOW })), ids([new2, new6]));
});

test("In All, applied roles sink to the end of their freshness tier — never across tiers", () => {
  const appliedIds = new Set([new2.id, open40.id]);
  const order = catalogueFor("all", feed, DEFAULT_FILTERS, context({ appliedIds })).map((o) => o.id);
  // Fresh tier (≤14 days): new6, open12 before the applied new2.
  assert.ok(order.indexOf(new2.id) > order.indexOf(new6.id) && order.indexOf(new2.id) > order.indexOf(open12.id));
  // …but the applied fresh role still comes before anything from an older tier.
  assert.ok(order.indexOf(new2.id) < order.indexOf(paid.id));
  // Open tier (15–60 days): paid before the applied open40; long-running evergreen still last.
  assert.ok(order.indexOf(open40.id) > order.indexOf(paid.id));
  assert.equal(order[order.length - 1], evergreen.id);
});

test("All exposes every active role (incl. long-running and undated); New view = New for you", () => {
  assert.deepEqual(ids(catalogueFor("all", feed, DEFAULT_FILTERS, context())), ids(feed));
  assert.deepEqual(ids(catalogueFor("new", feed, DEFAULT_FILTERS, context())), ids(newForYou(feed, { brief: brief(), now: NOW })));
});

test("Saving a role never removes it from New or All; Saved view lists saved roles", () => {
  const savedIds = new Set([new2.id, open12.id]);
  assert.ok(newForYou(feed, { brief: brief(), now: NOW }).includes(new2), "New doesn't read saved state at all");
  assert.deepEqual(ids(catalogueFor("saved", feed, DEFAULT_FILTERS, context({ savedIds }))), ids([new2, open12]));
  assert.equal(catalogueFor("all", feed, DEFAULT_FILTERS, context({ savedIds })).length, feed.length);
});

test("Quick controls and combinations: Remote/Hybrid, Sponsorship, Salary listed, Saved + filter, search + filter", () => {
  const offered = role({ createdAt: daysAgo(3), sponsorshipStatus: "confirmed", workArrangement: "Hybrid" });
  const list = [...feed, offered];
  assert.deepEqual(ids(catalogueFor("all", list, { ...DEFAULT_FILTERS, sponsorshipOffered: true }, context())), ids([offered]));
  assert.deepEqual(ids(catalogueFor("all", list, { ...DEFAULT_FILTERS, salaryListed: true }, context())), ids([paid]));
  assert.deepEqual(ids(catalogueFor("all", list, { ...DEFAULT_FILTERS, workTypes: ["Hybrid"] }, context())), ids([open12, offered]));
  // Within a dimension OR (Remote or Hybrid); across dimensions AND (Hybrid and sponsorship).
  assert.deepEqual(ids(catalogueFor("all", list, { ...DEFAULT_FILTERS, workTypes: ["Hybrid"], sponsorshipOffered: true }, context())), ids([offered]));
  assert.deepEqual(ids(catalogueFor("saved", list, { ...DEFAULT_FILTERS, workTypes: ["Hybrid"] }, context({ savedIds: new Set([open12.id, new2.id]) }))), ids([open12]));
  const named = role({ company: "Fyxer", createdAt: daysAgo(9), workArrangement: "Hybrid" });
  assert.deepEqual(ids(catalogueFor("all", searchOpportunities([...list, named], "fyx"), { ...DEFAULT_FILTERS, workTypes: ["Hybrid"] }, context())), ids([named]));
});

test("Search matches title or company, case-insensitively; blank query returns everything", () => {
  const fyxer = role({ company: "Fyxer", createdAt: daysAgo(9) });
  assert.deepEqual(searchOpportunities([fyxer, new2], "fyx"), [fyxer]);
  assert.equal(searchOpportunities([fyxer, new2], "  ").length, 2);
});

test("Missing salary / sponsorship / work arrangement are omitted, never implied", () => {
  assert.equal(formatSalaryCompact(open12), null);
  // Silence on sponsorship produces no signal at all (silence ≠ unavailable).
  assert.deepEqual(listingSignals(new2), []);
  assert.equal(placeLine(role({ location: null, workArrangement: null })), null);
  assert.equal(placeLine(role({ location: "Remote UK", workArrangement: "Remote" })), "Remote UK");
  assert.equal(placeLine(role({ location: "London", workArrangement: "Hybrid" })), "London · Hybrid");
});

test("Age reads as days, 'Still open' for long-running, never invented", () => {
  assert.equal(ageCaps(new2, NOW), "2 days");
  assert.equal(ageCaps(role({ createdAt: daysAgo(1) }), NOW), "1 day");
  assert.equal(ageCaps(evergreen, NOW), "Still open");
  assert.equal(ageCaps(undated, NOW), "Date not stated");
});

test("Monogram is the company's first letter or digit — or nothing", () => {
  assert.equal(monogram("metaview"), "M");
  assert.equal(monogram("3Shape"), "3");
  assert.equal(monogram("(Stealth)"), "S");
  assert.equal(monogram(null), null);
});
