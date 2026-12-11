import { test } from "node:test";
import assert from "node:assert/strict";
import { formatPostedMonthYear, formatPostedShort, formatSalaryCompact } from "./format";

test("compact salary keeps the stated numbers, only shortened", () => {
  assert.equal(formatSalaryCompact({ salaryMin: 60000, salaryMax: 80000, currency: "EUR", salaryIsEstimate: false }), "€60k – 80k");
  assert.equal(formatSalaryCompact({ salaryMin: 85000, salaryMax: null, currency: "GBP", salaryIsEstimate: false }), "£85k");
  assert.equal(formatSalaryCompact({ salaryMin: 55985, salaryMax: 55985, currency: "GBP", salaryIsEstimate: true }), "£56k est.");
  assert.equal(formatSalaryCompact({ salaryMin: 62500, salaryMax: 75000, currency: "GBP", salaryIsEstimate: false }), "£62.5k – 75k");
  assert.equal(formatSalaryCompact({ salaryMin: null, salaryMax: null, currency: "GBP", salaryIsEstimate: false }), null);
});

test("short posted dates", () => {
  const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString();
  assert.equal(formatPostedShort(daysAgo(0)), "Today");
  assert.equal(formatPostedShort(daysAgo(1)), "Yesterday");
  assert.equal(formatPostedShort(daysAgo(3)), "3 days ago");
  assert.equal(formatPostedShort(null), null);
});

test("older posted dates never hide a year that matters", () => {
  const now = new Date("2026-09-29T12:00:00Z").getTime();
  assert.equal(formatPostedShort("2026-08-12T10:00:00Z", now), "12 Aug");
  assert.equal(formatPostedShort("2025-04-04T11:37:24-04:00", now), "4 Apr 2025");
  assert.equal(formatPostedMonthYear("2025-04-04T11:37:24-04:00"), "Apr 2025");
});
