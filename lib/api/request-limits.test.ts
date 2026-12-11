import { test } from "node:test";
import assert from "node:assert/strict";
import { INTELLIGENCE_LIMITS, PREPARE_ANSWER_LIMITS, parseIntelligenceRequest, parsePrepareAnswerRequest } from "./request-limits";

const json = (v: unknown) => JSON.stringify(v);

test("intelligence: accepts only a supported provider id", () => {
  for (const id of ["greenhouse:monzo:123", "ashby:granola:0897636e-e415-493e-b501-7c610ea72eff", "lever:trustedhousesitters.com:abc", "workable:zoopla:ABC123"]) {
    assert.deepEqual(parseIntelligenceRequest(json({ id })), { ok: true, value: { id } });
  }
});

test("intelligence: refuses Adzuna and arbitrary URLs before anything is fetched (SSRF)", () => {
  for (const body of [
    { id: "adzuna:12345" },
    { id: "http://169.254.169.254/latest/meta-data" },
    { id: "greenhouse:http://evil.example/x" },
    { id: "greenhouse:monzo" },
    { opportunity: { id: "adzuna:1", source: "adzuna", descriptionType: "snippet", originalUrl: "http://127.0.0.1:22/" } },
  ]) {
    const r = parseIntelligenceRequest(json(body));
    assert.equal(r.ok, false, JSON.stringify(body));
    if (!r.ok) assert.equal(r.status, 400);
  }
});

test("intelligence: oversized or malformed bodies get a controlled error", () => {
  const big = parseIntelligenceRequest(json({ id: "greenhouse:monzo:1", description: "x".repeat(INTELLIGENCE_LIMITS.bodyChars) }));
  assert.deepEqual(big, { ok: false, status: 413, error: "This request is too large." });
  assert.equal(parseIntelligenceRequest("not json").ok, false);
  assert.equal(parseIntelligenceRequest("[]").ok, false);
  assert.equal(parseIntelligenceRequest(json({ id: 42 })).ok, false);
  assert.equal(parseIntelligenceRequest(json({ id: `greenhouse:monzo:${"1".repeat(400)}` })).ok, false);
});

const validAnswer = {
  question: "Why do you want to work here?",
  opportunityTitle: "Product Designer",
  opportunityCompany: "Granola",
  requirementSummaries: ["Ship polished product design"],
  evidenceSnippets: ["Ledger+: Redesigned onboarding after identifying significant drop-off."],
  interestedThemes: ["Fintech"],
};

test("prepare-answer: a normal request passes through unchanged", () => {
  const r = parsePrepareAnswerRequest(json(validAnswer));
  assert.deepEqual(r, { ok: true, value: validAnswer });
});

test("prepare-answer: oversized fields are rejected, never truncated", () => {
  const L = PREPARE_ANSWER_LIMITS;
  const cases: [string, unknown][] = [
    ["question", { ...validAnswer, question: "q".repeat(L.questionChars + 1) }],
    ["requirement count", { ...validAnswer, requirementSummaries: Array(L.requirementItems + 1).fill("r") }],
    ["requirement length", { ...validAnswer, requirementSummaries: ["r".repeat(L.requirementChars + 1)] }],
    ["evidence count", { ...validAnswer, evidenceSnippets: Array(L.evidenceItems + 1).fill("e") }],
    ["theme length", { ...validAnswer, interestedThemes: ["t".repeat(L.themeChars + 1)] }],
    ["whole body", { ...validAnswer, padding: "x".repeat(L.bodyChars) }],
  ];
  for (const [label, body] of cases) {
    const r = parsePrepareAnswerRequest(json(body));
    assert.equal(r.ok, false, label);
    if (!r.ok) assert.equal(r.status, 413, label);
  }
});

test("prepare-answer: missing question and wrong types get a 400", () => {
  for (const body of [{ ...validAnswer, question: "  " }, { ...validAnswer, question: 5 }, { ...validAnswer, evidenceSnippets: [1, 2] }, { ...validAnswer, opportunityTitle: { x: 1 } }]) {
    const r = parsePrepareAnswerRequest(json(body));
    assert.equal(r.ok, false);
    if (!r.ok) assert.equal(r.status, 400);
  }
});
