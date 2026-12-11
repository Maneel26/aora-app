import { test } from "node:test";
import assert from "node:assert/strict";
import { chipClassFor, pruneBaseline } from "./chipPresence";

const none = new Set<string>();

test("chips present while the list settles (initial render / hydration) never animate in", () => {
  // Before settling, baseline is null: nothing gets an entrance, whatever its key.
  for (const key of ["Product Designer", "Senior Product Designer"]) assert.equal(chipClassFor(key, null, none), "");
  // Once settled, the chips that were there remain un-animated.
  const baseline = new Set(["Product Designer", "Senior Product Designer"]);
  assert.equal(chipClassFor("Product Designer", baseline, none), "");
});

test("lifecycle: new chip enters → removal exits → same chip added again enters again", () => {
  let baseline: ReadonlySet<string> = new Set(["Product Designer"]);
  let keys = ["Product Designer"];

  // Added after settling → entrance.
  keys = [...keys, "Design Lead"];
  baseline = pruneBaseline(baseline, keys);
  assert.equal(chipClassFor("Design Lead", baseline, none), "motion-chip-in");

  // Remove → exit while it plays…
  assert.equal(chipClassFor("Design Lead", baseline, new Set(["Design Lead"])), "motion-chip-out");
  // …then the real removal; the presence system forgets it.
  keys = ["Product Designer"];
  baseline = pruneBaseline(baseline, keys);
  assert.ok(!baseline.has("Design Lead"));

  // The same chip added again → entrance plays again.
  keys = [...keys, "Design Lead"];
  baseline = pruneBaseline(baseline, keys);
  assert.equal(chipClassFor("Design Lead", baseline, none), "motion-chip-in");
  // Untouched chips never re-animate.
  assert.equal(chipClassFor("Product Designer", baseline, none), "");
});

test("a chip that was part of the initial set, removed and added back, animates in", () => {
  let baseline: ReadonlySet<string> = new Set(["Fintech", "AI products"]);
  baseline = pruneBaseline(baseline, ["AI products"]); // Fintech removed
  assert.equal(chipClassFor("Fintech", baseline, none), "motion-chip-in"); // re-added
  assert.equal(chipClassFor("AI products", baseline, none), "");
});

test("pruneBaseline keeps the same Set when nothing left (no needless re-render)", () => {
  const baseline = new Set(["a", "b"]);
  assert.equal(pruneBaseline(baseline, ["a", "b", "c"]), baseline);
});
