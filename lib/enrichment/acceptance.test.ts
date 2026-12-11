import { test } from "node:test";
import assert from "node:assert/strict";
import { isAcceptableStructuredText, looksLikeSameJob } from "./acceptance";

const ADZUNA_EXCERPT = "a".repeat(500); // Adzuna's own hard cap, per the Stage 20 investigation.

test("accepts text that is substantially longer than the provider excerpt", () => {
  assert.equal(isAcceptableStructuredText("b".repeat(1000), ADZUNA_EXCERPT), true);
});

test("rejects text that is shorter than the provider excerpt", () => {
  assert.equal(isAcceptableStructuredText("too short", ADZUNA_EXCERPT), false);
});

test("rejects text only marginally longer than the provider excerpt (fails the ratio, not just the floor)", () => {
  assert.equal(isAcceptableStructuredText("b".repeat(520), ADZUNA_EXCERPT), false);
});

test("rejects text below the absolute floor even with no provider excerpt to compare against", () => {
  assert.equal(isAcceptableStructuredText("short", null), false);
});

test("accepts text above the absolute floor when there's no provider excerpt to compare against", () => {
  assert.equal(isAcceptableStructuredText("c".repeat(300), null), true);
});

test("rejects obvious interstitial/error content even if long enough", () => {
  const text = "Access Denied. " + "filler ".repeat(100);
  assert.equal(isAcceptableStructuredText(text, null), false);
});

test("rejects a login-wall page", () => {
  const text = "Please log in to view this content. " + "filler ".repeat(100);
  assert.equal(isAcceptableStructuredText(text, null), false);
});

test("looksLikeSameJob accepts titles that share a significant word", () => {
  assert.equal(looksLikeSameJob("Senior Product Designer", "Senior Product Designer / Retail Designer"), true);
});

test("looksLikeSameJob rejects titles with no meaningful overlap", () => {
  assert.equal(looksLikeSameJob("Senior Product Designer", "Warehouse Operative"), false);
});

test("looksLikeSameJob doesn't reject solely because the candidate has no title at all", () => {
  assert.equal(looksLikeSameJob("Senior Product Designer", undefined), true);
});
