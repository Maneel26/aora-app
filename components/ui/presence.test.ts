import { test } from "node:test";
import assert from "node:assert/strict";
import { arrivedBySwitch, exitWaitMs, PresencePhase, presenceFor, presenceView, settledPhase } from "./presence";

/** Drives the lifecycle the way usePresence does: prop changes, then pending steps settle. */
function run(start: PresencePhase, steps: ("open" | "close" | "settle")[]): PresencePhase[] {
  let phase = start;
  const seen: PresencePhase[] = [];
  for (const step of steps) {
    phase = step === "settle" ? settledPhase(phase) : presenceFor(phase, step === "open");
    seen.push(phase);
  }
  return seen;
}

test("opening mounts with the closed styles first, then shows", () => {
  assert.deepEqual(run("closed", ["open", "settle"]), ["opening", "open"]);
  assert.deepEqual(presenceView("opening"), { mounted: true, dataState: "closed", interactive: true });
  assert.deepEqual(presenceView("open"), { mounted: true, dataState: "open", interactive: true });
});

test("closing stays mounted (inert) while the exit plays, then unmounts", () => {
  assert.deepEqual(run("open", ["close"]), ["closing"]);
  assert.deepEqual(presenceView("closing"), { mounted: true, dataState: "closed", interactive: false });
  assert.deepEqual(run("closing", ["settle"]), ["closed"]);
  assert.equal(presenceView("closed").mounted, false);
});

test("reduced motion: nothing waits for an exit that isn't shown", () => {
  assert.equal(exitWaitMs(180, true), 0);
  assert.equal(exitWaitMs(180, false), 180);
});

test("reopening during the exit and closing during the entrance never leave a stuck layer", () => {
  assert.deepEqual(run("open", ["close", "open", "settle"]), ["closing", "opening", "open"]);
  assert.deepEqual(run("closed", ["open", "close", "settle"]), ["opening", "closing", "closed"]);
  // Repeated closes (e.g. Escape pressed again during the exit) are no-ops.
  assert.deepEqual(run("open", ["close", "close", "close", "settle"]), ["closing", "closing", "closing", "closed"]);
  // Repeated opens while open are no-ops (no replayed entrance).
  assert.deepEqual(run("open", ["open", "open"]), ["open", "open"]);
});

test("switching object while open is a content switch, not a shell re-entry", () => {
  // The presence phase does not change when only the object changes…
  assert.equal(presenceFor("open", true), "open");
  // …and the content knows it arrived by switching.
  assert.equal(arrivedBySwitch({ open: true, key: "metaview" }, true, "monzo"), true);
});

test("the first object on open and a closed layer never count as a switch", () => {
  assert.equal(arrivedBySwitch({ open: false, key: null }, true, "metaview"), false);
  assert.equal(arrivedBySwitch({ open: false, key: "metaview" }, true, "monzo"), false); // reopened on another role
  assert.equal(arrivedBySwitch({ open: true, key: "metaview" }, true, "metaview"), false);
  assert.equal(arrivedBySwitch({ open: true, key: "metaview" }, false, null), false);
});

test("rapid A → B → C ends on C as a switch, with one shell", () => {
  let prev = { open: true, key: "a" as string | null };
  for (const key of ["b", "c"]) {
    assert.equal(arrivedBySwitch(prev, true, key), true);
    prev = { open: true, key };
  }
  assert.equal(presenceFor("open", true), "open");
});
