import { test } from "node:test";
import assert from "node:assert/strict";
import { freshnessOf, isNewThisWeek } from "./freshness";

const NOW = new Date("2026-09-29T12:00:00Z").getTime();
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

test("fresh / open / long_running by reliable publication date", () => {
  assert.equal(freshnessOf({ publishedAt: daysAgo(0), listed: true }, NOW), "fresh");
  assert.equal(freshnessOf({ publishedAt: daysAgo(14), listed: true }, NOW), "fresh");
  assert.equal(freshnessOf({ publishedAt: daysAgo(15), listed: true }, NOW), "open");
  assert.equal(freshnessOf({ publishedAt: daysAgo(60), listed: true }, NOW), "open");
  assert.equal(freshnessOf({ publishedAt: daysAgo(61), listed: true }, NOW), "long_running");
  // Monzo's pipeline role, first published 4 Apr 2025.
  assert.equal(freshnessOf({ publishedAt: "2025-04-04T11:37:24-04:00", listed: true }, NOW), "long_running");
});

test("no reliable date (Lever) is open — never guessed old or new", () => {
  assert.equal(freshnessOf({ publishedAt: null, listed: true }, NOW), "open");
  assert.equal(freshnessOf({ publishedAt: "not a date", listed: true }, NOW), "open");
  assert.equal(isNewThisWeek(null, NOW), false);
});

test("closed only when absent from a successful fetch, or a real deadline has passed", () => {
  assert.equal(freshnessOf({ publishedAt: daysAgo(2), listed: false }, NOW), "closed");
  assert.equal(freshnessOf({ publishedAt: daysAgo(2), applicationDeadline: daysAgo(1), listed: true }, NOW), "closed");
  assert.equal(freshnessOf({ publishedAt: daysAgo(2), applicationDeadline: "2026-10-01T03:00:00-04:00", listed: true }, NOW), "fresh");
});

test("New this week = reliable date within 7 days", () => {
  assert.equal(isNewThisWeek(daysAgo(7), NOW), true);
  assert.equal(isNewThisWeek(daysAgo(8), NOW), false);
});
