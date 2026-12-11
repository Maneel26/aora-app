import { test } from "node:test";
import assert from "node:assert/strict";
import { clearRecords, readRecords, writeRecords } from "./applications/storage";
import { clearPreferences, readPreferences, writePreferences } from "./search-preferences/storage";
import { initialPreferences } from "./profile-data";
import { OpportunityRecords } from "./applications/types";

/** A minimal browser: localStorage + events, enough for the storage modules. */
function fakeWindow() {
  const store = new Map<string, string>();
  const events: string[] = [];
  const win = {
    localStorage: {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    },
    dispatchEvent: (e: Event) => {
      events.push(e.type);
      return true;
    },
  };
  (globalThis as unknown as { window: unknown }).window = win;
  return { store, events };
}

const record: OpportunityRecords = {
  "ashby:granola:1": {
    opportunity: {
      id: "ashby:granola:1",
      title: "Product Designer",
      company: "Granola",
      location: "London",
      source: "ashby",
      salaryMin: null,
      salaryMax: null,
      currency: null,
      salaryIsEstimate: false,
      originalUrl: "https://jobs.ashbyhq.com/granola/1",
      applicationUrl: "https://jobs.ashbyhq.com/granola/1/application",
      createdAt: null,
      description: "Full description",
      descriptionType: "full",
    },
    saved: true,
    status: "applied",
    interestedAt: "2026-09-29T09:00:00.000Z",
    applicationOpenedAt: "2026-09-29T09:05:00.000Z",
    appliedAt: "2026-09-29T09:30:00.000Z",
    intelligence: null,
    preparation: { cvNotes: "", answers: [{ question: "Why?", answer: "Because." }], interviewNotes: "" },
    listingStatus: "listed",
    listingCheckedAt: "2026-09-29T09:00:00.000Z",
  },
};

test("reset removes visitor activity and restores the neutral Search brief — nothing else", () => {
  const { store } = fakeWindow();
  writePreferences({ ...initialPreferences, salary: { minimum: 90000, notImportant: false }, sponsorship: { prioritiseOffered: true } });
  writeRecords(record);
  store.set("aora:sidebar-collapsed", "1");

  assert.equal(readRecords()["ashby:granola:1"].status, "applied");
  assert.equal(readRecords()["ashby:granola:1"].preparation.answers.length, 1);

  assert.equal(clearPreferences(), true);
  assert.equal(clearRecords(), true);

  assert.deepEqual(readRecords(), {});
  assert.deepEqual(readPreferences(), initialPreferences);
  assert.equal(readPreferences().salary.notImportant, true);
  assert.equal(readPreferences().sponsorship.prioritiseOffered, false);
  // A view preference, not activity — untouched.
  assert.equal(store.get("aora:sidebar-collapsed"), "1");
});

test("reset tells open views (sidebar count) that records changed", () => {
  const { events } = fakeWindow();
  clearRecords();
  assert.ok(events.includes("aora:records-changed"));
});

test("reset reports failure instead of pretending, when storage refuses", () => {
  fakeWindow();
  const w = (globalThis as unknown as { window: { localStorage: { removeItem: () => void } } }).window;
  w.localStorage.removeItem = () => {
    throw new Error("SecurityError");
  };
  assert.equal(clearPreferences(), false);
  assert.equal(clearRecords(), false);
});
