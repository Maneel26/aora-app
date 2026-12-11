import { test } from "node:test";
import assert from "node:assert/strict";
import { isObviousNonMatch } from "./title-guard";

const REJECTED_TITLES = [
  "Product Design Technology Teacher",
  "Product Design Teacher",
  "Product Design Tutor",
  "Product Design Lecturer",
  "Product Design Engineer",
  "Product Design Engineer (Manufacturing)",
  "Product Design Engineer (physial product, NPD)",
  "Senior Product Design Engineer",
  "Junior Product Design Technician",
  // Trailing location/work-arrangement decorations must not change the decision — the guard
  // should see the same underlying role title with or without them.
  "Product Design Engineer - London",
  "Product Design Engineer - London (Remote)",
  "Senior Product Design Engineer – Birmingham",
  "Product Design Lecturer (Part Time)",
];

const ACCEPTED_TITLES = [
  "Senior Product Designer",
  "Staff Product Designer",
  "Lead Product Designer",
  "Senior Product Designer – AI",
  "Senior Product Designer, Verification",
  "Product Designer – Retail Experience",
  "Product Designer – Developer Experience",
  "Product Designer",
  "Senior Product Designer - Retail Designer", // "Retail Designer" is a real, ambiguous title the
  // guard deliberately leaves to the AI classifier — it must not blacklist "Retail" in isolation.
  "Product Designer for Teacher Training Platform", // "Teacher" appears, but not as the title's
  // own job-function tail — this is the false-positive risk a blind word match would create.
];

test("title guard rejects high-confidence non-matches", () => {
  for (const title of REJECTED_TITLES) {
    assert.equal(isObviousNonMatch(title), true, `expected "${title}" to be rejected`);
  }
});

test("title guard keeps genuinely eligible or ambiguous titles", () => {
  for (const title of ACCEPTED_TITLES) {
    assert.equal(isObviousNonMatch(title), false, `expected "${title}" to be accepted`);
  }
});
