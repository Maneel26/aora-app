import { test } from "node:test";
import assert from "node:assert/strict";
import { readSponsorship } from "./sponsorship";

test("silence is not_stated, never unavailable", () => {
  assert.deepEqual(readSponsorship("We build payments software. You will design flows."), { status: "not_stated", evidence: null });
  assert.equal(readSponsorship(null).status, "not_stated");
});

test("right to work alone is not a sponsorship statement", () => {
  assert.equal(readSponsorship("You must have the right to work in the UK.").status, "not_stated");
});

test("explicit ruling-out sentences are unavailable, with evidence", () => {
  for (const text of [
    "Unfortunately we are unable to offer visa sponsorship for this role.",
    "We do not sponsor visas.",
    "No visa sponsorship is available.",
    "You must have the right to work in the UK without the need for sponsorship.",
    "Sponsorship is not available for this position.",
  ]) {
    const read = readSponsorship(`About the role. ${text} Apply now.`);
    assert.equal(read.status, "unavailable", text);
    assert.equal(read.evidence, text);
  }
});

test("explicit offering sentences are confirmed, with evidence", () => {
  for (const text of [
    "Visa sponsorship is available for this role.",
    "We offer visa sponsorship for eligible candidates.",
    "We can sponsor visas for the right candidate.",
    "We are a licensed Skilled Worker sponsor.",
  ]) {
    const read = readSponsorship(`Intro line. ${text}`);
    assert.equal(read.status, "confirmed", text);
    assert.equal(read.evidence, text);
  }
});

test("conflicting UK statements are treated as not stated", () => {
  assert.equal(readSponsorship("Visa sponsorship is available for this role. Unfortunately we are unable to offer visa sponsorship.").status, "not_stated");
});

test("a ruling-out scoped to another country doesn't count against the UK", () => {
  const read = readSponsorship("Visa sponsorship is available in the UK. We are unable to sponsor visas in the US.");
  assert.deepEqual(read, { status: "confirmed", evidence: "Visa sponsorship is available in the UK." });
  assert.equal(readSponsorship("We are unable to sponsor visas in the US.").status, "not_stated");
});

test("unrelated uses of 'sponsor' don't count", () => {
  assert.equal(readSponsorship("We sponsor local hackathons and design meetups.").status, "not_stated");
});

test("an offer scoped to another country is not a UK offer", () => {
  const n8n = "We can sponsor visas to Germany; for any other country, you need to have existing right to work.";
  assert.deepEqual(readSponsorship(`Intro. ${n8n}`), { status: "unavailable", evidence: n8n });
  assert.equal(readSponsorship("We can sponsor visas for candidates relocating to Canada.").status, "not_stated");
  assert.equal(readSponsorship("We can sponsor visas in the UK and Ireland.").status, "confirmed");
});
