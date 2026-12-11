import { test } from "node:test";
import assert from "node:assert/strict";
import { assessUkEligibility } from "./uk-eligibility";

test("UK cities and explicit UK labels are eligible", () => {
  assert.deepEqual(assessUkEligibility(["London, England"]), { eligible: true, locality: "London" });
  assert.deepEqual(assessUkEligibility(["Manchester"]), { eligible: true, locality: "Manchester" });
  assert.deepEqual(assessUkEligibility(["Birmingham, UK"]), { eligible: true, locality: "Birmingham" });
  assert.deepEqual(assessUkEligibility(["United Kingdom"]), { eligible: true, locality: null });
  assert.deepEqual(assessUkEligibility(["Remote (UK)"]), { eligible: true, locality: null });
});

test("multi-city UK listings are eligible but get no single locality", () => {
  assert.deepEqual(assessUkEligibility(["Cardiff, London or Remote (UK)"]), { eligible: true, locality: null });
});

test("a UK location among non-UK ones is eligible (e.g. London / New York)", () => {
  assert.deepEqual(assessUkEligibility(["London", "New York"]), { eligible: true, locality: "London" });
  assert.equal(assessUkEligibility(["Ireland / United Kingdom"]).eligible, true);
});

test("Europe/EMEA remote is eligible only when the UK is explicitly listed", () => {
  assert.equal(assessUkEligibility(["Germany", "Portugal", "United Kingdom", "Spain"]).eligible, true);
  assert.equal(assessUkEligibility(["Remote - EMEA"]).eligible, false);
  assert.equal(assessUkEligibility(["Europe"]).eligible, false);
  assert.equal(assessUkEligibility(["Remote"]).eligible, false);
});

test("structured country fields count (GB / United Kingdom)", () => {
  assert.equal(assessUkEligibility(["Remote"], ["GB"]).eligible, true);
  assert.equal(assessUkEligibility(["Remote"], ["United Kingdom"]).eligible, true);
  assert.equal(assessUkEligibility(["Remote"], ["DE"]).eligible, false);
});

test("UK city names outside the UK are not eligible", () => {
  assert.equal(assessUkEligibility(["Cambridge, MA"]).eligible, false);
  assert.equal(assessUkEligibility(["London, Ontario"]).eligible, false);
  assert.equal(assessUkEligibility(["Birmingham, Alabama"]).eligible, false);
  assert.equal(assessUkEligibility(["Boston, New England"]).eligible, false);
});

test("non-UK locations are excluded", () => {
  assert.equal(assessUkEligibility(["Dublin, Ireland"]).eligible, false);
  assert.equal(assessUkEligibility(["San Francisco"]).eligible, false);
  assert.equal(assessUkEligibility([null, undefined, ""]).eligible, false);
});
