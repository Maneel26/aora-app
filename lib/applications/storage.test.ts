import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizeRecords } from "./storage";

const VALID_SNAPSHOT = {
  id: "adzuna:1",
  title: "Senior Product Designer",
  company: "Acme",
  location: "London",
  source: "adzuna",
  salaryMin: 50000,
  salaryMax: 60000,
  currency: "GBP",
  salaryIsEstimate: false,
  originalUrl: "https://example.com/job/1",
  createdAt: "2026-01-01T00:00:00.000Z",
};

test("sanitizeRecords never throws on garbage input", () => {
  assert.deepEqual(sanitizeRecords(null), {});
  assert.deepEqual(sanitizeRecords(undefined), {});
  assert.deepEqual(sanitizeRecords("not an object"), {});
  assert.deepEqual(sanitizeRecords(42), {});
  assert.deepEqual(sanitizeRecords([1, 2, 3]), {});
});

test("drops a record with neither saved nor an active status — never resurrects an inert row", () => {
  const result = sanitizeRecords({
    "adzuna:1": { opportunity: VALID_SNAPSHOT, saved: false, status: "none", interestedAt: null, appliedAt: null, intelligence: null, preparation: {} },
  });
  assert.deepEqual(result, {});
});

test("keeps a saved-only record even with status none", () => {
  const result = sanitizeRecords({
    "adzuna:1": { opportunity: VALID_SNAPSHOT, saved: true, status: "none", interestedAt: null, appliedAt: null, intelligence: null, preparation: {} },
  });
  assert.equal(result["adzuna:1"]?.saved, true);
  assert.equal(result["adzuna:1"]?.status, "none");
});

test("keeps a valid interested record and sanitizes its fields", () => {
  const result = sanitizeRecords({
    "adzuna:1": {
      opportunity: VALID_SNAPSHOT,
      saved: false,
      status: "interested",
      interestedAt: "2026-01-02T00:00:00.000Z",
      appliedAt: null,
      intelligence: null,
      preparation: { cvNotes: "lead with X", answers: [{ question: "Why?", answer: "Because." }], interviewNotes: null },
    },
  });
  assert.equal(result["adzuna:1"]?.status, "interested");
  assert.equal(result["adzuna:1"]?.preparation.cvNotes, "lead with X");
  assert.deepEqual(result["adzuna:1"]?.preparation.answers, [{ question: "Why?", answer: "Because." }]);
});

test("recovers the id from the record's own storage key when the snapshot's own id field is corrupted", () => {
  const corrupted = { ...VALID_SNAPSHOT, id: 12345 };
  const result = sanitizeRecords({
    "adzuna:1": { opportunity: corrupted, saved: true, status: "none", interestedAt: null, appliedAt: null, intelligence: null, preparation: {} },
  });
  assert.equal(result["adzuna:1"]?.opportunity.id, "adzuna:1");
});

test("drops a record with a missing title or source — not enough to display", () => {
  const result = sanitizeRecords({
    "adzuna:1": { opportunity: { ...VALID_SNAPSHOT, title: undefined }, saved: true, status: "none", interestedAt: null, appliedAt: null, intelligence: null, preparation: {} },
  });
  assert.deepEqual(result, {});
});

test("an invalid status string falls back to 'none', not a thrown error or a fabricated status", () => {
  const result = sanitizeRecords({
    "adzuna:1": { opportunity: VALID_SNAPSHOT, saved: true, status: "withdrawn", interestedAt: null, appliedAt: null, intelligence: null, preparation: {} },
  });
  assert.equal(result["adzuna:1"]?.status, "none");
});

test("a malformed intelligence payload (wrong status value) is treated as not-yet-captured, never trusted blindly", () => {
  const result = sanitizeRecords({
    "adzuna:1": {
      opportunity: VALID_SNAPSHOT,
      saved: false,
      status: "interested",
      interestedAt: "2026-01-01T00:00:00.000Z",
      appliedAt: null,
      intelligence: { status: "corrupted-garbage" },
      preparation: {},
    },
  });
  assert.equal(result["adzuna:1"]?.intelligence, null);
});

test("records saved before applicationUrl/applicationOpenedAt existed default both to null", () => {
  const result = sanitizeRecords({
    "adzuna:1": { opportunity: VALID_SNAPSHOT, saved: false, status: "interested", interestedAt: "2026-01-02T00:00:00.000Z", appliedAt: null, intelligence: null, preparation: {} },
  });
  assert.equal(result["adzuna:1"]?.opportunity.applicationUrl, null);
  assert.equal(result["adzuna:1"]?.applicationOpenedAt, null);
  assert.equal(result["adzuna:1"]?.status, "interested");
});

test("applicationUrl and applicationOpenedAt round-trip; malformed values fall back to null", () => {
  const snapshot = { ...VALID_SNAPSHOT, id: "ashby:granola:1", source: "ashby", applicationUrl: "https://jobs.ashbyhq.com/granola/1/application" };
  const result = sanitizeRecords({
    "ashby:granola:1": { opportunity: snapshot, saved: false, status: "interested", interestedAt: "2026-01-02T00:00:00.000Z", applicationOpenedAt: "2026-01-03T00:00:00.000Z", appliedAt: null, intelligence: null, preparation: {} },
    "ashby:granola:2": { opportunity: { ...snapshot, id: "ashby:granola:2", applicationUrl: 42 }, saved: false, status: "interested", applicationOpenedAt: 7, preparation: {} },
  });
  assert.equal(result["ashby:granola:1"]?.opportunity.applicationUrl, "https://jobs.ashbyhq.com/granola/1/application");
  assert.equal(result["ashby:granola:1"]?.applicationOpenedAt, "2026-01-03T00:00:00.000Z");
  assert.equal(result["ashby:granola:2"]?.opportunity.applicationUrl, null);
  assert.equal(result["ashby:granola:2"]?.applicationOpenedAt, null);
});
