import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { MOTION_MS } from "./motion";

const css = readFileSync(join(__dirname, "..", "app", "globals.css"), "utf8");

test("motion durations in lib/motion.ts match the CSS tokens", () => {
  for (const [key, ms] of Object.entries(MOTION_MS)) {
    const name = key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`); // panelExit → panel-exit
    const m = css.match(new RegExp(`--motion-${name}:\\s*(\\d+)ms`));
    assert.ok(m, `--motion-${name} is defined in globals.css`);
    assert.equal(Number(m[1]), ms, `--motion-${name}`);
  }
});

test("no component stylesheet transitions every property", () => {
  const code = css.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!/transition(-property)?:\s*all\b/.test(code), "globals.css never uses transition: all");
});

test("reduced motion removes press scaling, nudges, indicator travel and entrances", () => {
  const reduce = css.slice(css.lastIndexOf("@media (prefers-reduced-motion: reduce)"));
  for (const cls of ["motion-press", "motion-nudge", "motion-indicator", "motion-content-in", "motion-chip-in", "motion-chip-out", "motion-panel", "motion-scrim", "motion-switch"]) {
    assert.ok(reduce.includes(`.${cls}`), `${cls} is handled under reduced motion`);
  }
});
