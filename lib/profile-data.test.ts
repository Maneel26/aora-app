import { test } from "node:test";
import assert from "node:assert/strict";
import { initialPreferences } from "./profile-data";
import { sanitizePreferences } from "./search-preferences/storage";
import { generatePreferenceSummary } from "./profile-summary";

test("public demo defaults are neutral: no salary floor, no sponsorship prioritisation", () => {
  assert.deepEqual(initialPreferences.roles, ["Product Designer", "Senior Product Designer"]);
  assert.deepEqual(initialPreferences.workArrangements, ["Remote", "Hybrid"]);
  assert.deepEqual(initialPreferences.salary, { minimum: null, notImportant: true });
  assert.deepEqual(initialPreferences.sponsorship, { prioritiseOffered: false });
  assert.deepEqual(initialPreferences.interestedThemes, ["Fintech", "AI products", "0→1 products"]);
});

test("a fresh visitor (nothing stored) and a reset brief both resolve to the neutral defaults", () => {
  assert.deepEqual(sanitizePreferences(null), initialPreferences);
  assert.deepEqual(sanitizePreferences(undefined), initialPreferences);
});

test("the default summary says nothing about salary or sponsorship", () => {
  const { line } = generatePreferenceSummary(initialPreferences);
  assert.equal(line, "Product Designer and Senior Product Designer · UK · Remote or hybrid");
  assert.doesNotMatch(line, /£|sponsor/i);
});

test("the bundled defaults carry no work-authorisation fields", () => {
  assert.deepEqual(Object.keys(initialPreferences).sort(), ["interestedThemes", "roles", "salary", "sponsorship", "workArrangements"]);
});
