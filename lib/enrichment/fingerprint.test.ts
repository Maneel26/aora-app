import { test } from "node:test";
import assert from "node:assert/strict";
import { fingerprintSourceText } from "./fingerprint";

test("is deterministic for the same text", () => {
  const text = "Senior Product Designer at Ocho.";
  assert.equal(fingerprintSourceText(text), fingerprintSourceText(text));
});

test("differs for different text", () => {
  assert.notEqual(fingerprintSourceText("Adzuna's 500-char snippet..."), fingerprintSourceText("The full enriched listing text..."));
});

test("differs even for a single-character change", () => {
  assert.notEqual(fingerprintSourceText("Senior Product Designer"), fingerprintSourceText("Senior Product Designers"));
});
