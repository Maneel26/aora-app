import { test } from "node:test";
import assert from "node:assert/strict";
import { formatGbp, generatePreferenceSummary } from "./profile-summary";
import { initialPreferences } from "./profile-data";

test("compact summary mirrors the brief", () => {
  const summary = generatePreferenceSummary({
    ...initialPreferences,
    salary: { minimum: 55000, notImportant: false },
    sponsorship: { prioritiseOffered: true },
    interestedThemes: ["Fintech", "AI products"],
  });
  assert.equal(summary.line, "Product Designer and Senior Product Designer · UK · Remote or hybrid · £55k+ · Sponsorship prioritised");
  assert.equal(summary.interests, "Interested in Fintech and AI products");
});

test("summary omits what isn't set", () => {
  const summary = generatePreferenceSummary({
    ...initialPreferences,
    roles: ["Product Designer"],
    workArrangements: ["Remote", "Hybrid", "Onsite"],
    salary: { minimum: 55000, notImportant: true },
    sponsorship: { prioritiseOffered: false },
    interestedThemes: [],
  });
  assert.deepEqual(summary, { line: "Product Designer · UK", interests: null });
});

test("salary uses UK formatting", () => {
  assert.equal(formatGbp(55000), "£55,000");
  assert.equal(formatGbp(120500), "£120,500");
});
