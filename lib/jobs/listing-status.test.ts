import { test } from "node:test";
import assert from "node:assert/strict";
import { checkListings, parseAtsId } from "./listing-status";
import { reconcileListing } from "@/lib/applications/listing";
import { OpportunityRecord } from "@/lib/applications/types";
import { emptyPreparation } from "@/lib/applications/types";

test("ids with dotted identifiers parse", () => {
  assert.deepEqual(parseAtsId("ashby:checkout.com:52155ca0"), { ats: "ashby", identifier: "checkout.com", jobId: "52155ca0" });
  assert.equal(parseAtsId("adzuna:5123"), null);
});

const monzo = (jobIds: string[], deadline: string | null = null) => async () => new Map(jobIds.map((id) => [id, { applicationDeadline: deadline }]));

test("present → listed; absent from a successful feed → not_listed", async () => {
  const checks = await checkListings(["greenhouse:monzo:1", "greenhouse:monzo:2"], { listers: { greenhouse: monzo(["1"]) } });
  assert.deepEqual(checks, { "greenhouse:monzo:1": "listed", "greenhouse:monzo:2": "not_listed" });
});

test("a failed fetch is unknown — never closed", async () => {
  const failing = async () => {
    throw new Error("HTTP 503");
  };
  const checks = await checkListings(["greenhouse:monzo:1"], { listers: { greenhouse: failing } });
  assert.deepEqual(checks, { "greenhouse:monzo:1": "unknown" });
});

test("passed deadline, unknown boards and non-ATS ids", async () => {
  const now = new Date("2026-09-29T12:00:00Z").getTime();
  const checks = await checkListings(["greenhouse:monzo:1", "greenhouse:not-in-registry:9", "adzuna:5123"], { listers: { greenhouse: monzo(["1"], "2026-09-01T00:00:00Z") }, now });
  assert.deepEqual(checks, { "greenhouse:monzo:1": "deadline_passed", "greenhouse:not-in-registry:9": "unknown", "adzuna:5123": "unknown" });
});

test("reconciliation never deletes, never closes on unknown, and reopens a reappearing role", () => {
  const record: OpportunityRecord = {
    opportunity: { id: "greenhouse:monzo:2", title: "Lead Product Designer", company: "Monzo", location: null, source: "greenhouse", salaryMin: null, salaryMax: null, currency: null, salaryIsEstimate: false, originalUrl: null, applicationUrl: null, createdAt: null, description: null, descriptionType: null },
    saved: false, status: "applied", interestedAt: "2026-09-01", applicationOpenedAt: null, appliedAt: "2026-09-02", intelligence: null, preparation: emptyPreparation(),
    listingStatus: "listed", listingCheckedAt: "2026-09-28T00:00:00Z",
  };
  assert.equal(reconcileListing(record, "unknown", "2026-09-29T00:00:00Z"), record);
  const closed = reconcileListing(record, "not_listed", "2026-09-29T00:00:00Z");
  assert.equal(closed.listingStatus, "no_longer_listed");
  assert.equal(closed.status, "applied");
  assert.equal(closed.appliedAt, "2026-09-02");
  assert.equal(reconcileListing(closed, "listed", "2026-09-30T00:00:00Z").listingStatus, "listed");
  assert.equal(reconcileListing(record, "deadline_passed", "2026-09-29T00:00:00Z").listingStatus, "no_longer_listed");
});
