import { test } from "node:test";
import assert from "node:assert/strict";
import { clearIntelligenceMemory, recallIntelligence, rememberIntelligence, revealStep, REVEAL_MAX_STEP, REVEAL_STEP_MS } from "./intelligenceCache";
import { MOTION_MS } from "../../../lib/motion";
import type { OpportunityIntelligencePayload } from "@/lib/opportunity-intelligence/types";

const payload = { status: "unavailable", reason: "uncertain" } as unknown as OpportunityIntelligencePayload;

test("recall is empty for unknown or missing ids", () => {
  clearIntelligenceMemory();
  assert.equal(recallIntelligence("a"), undefined);
  assert.equal(recallIntelligence(null), undefined);
});

test("remembered intelligence is recalled by opportunity id only", () => {
  clearIntelligenceMemory();
  rememberIntelligence("a", payload);
  assert.equal(recallIntelligence("a"), payload);
  assert.equal(recallIntelligence("b"), undefined);
});

test("reveal steps are clamped to the budgeted range", () => {
  assert.equal(revealStep(-3), 0);
  assert.equal(revealStep(4), 4);
  assert.equal(revealStep(40), REVEAL_MAX_STEP);
});

test("the whole reveal settles inside 300ms", () => {
  assert.ok(REVEAL_MAX_STEP * REVEAL_STEP_MS + MOTION_MS.fast < 300);
});
