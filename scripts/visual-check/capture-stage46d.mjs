import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { withBrowser } from "./cdp.mjs";
// Stage 46D — AI analysis motion in the role drawer. Captures the reading state (Overview + Aora tab),
// the arrival reveal (GIF), a reopened role (results instantly, no replay), a tab switch (no replay)
// and reduced motion. The analysis request is HELD by the browser (cdp holdRequests) so the reading
// state stays on screen for the capture, then released to trigger the arrival on cue. The first open
// warms the dev server's in-memory analysis cache (one real analysis); every later open reuses it.
// Asserts the 46D rules in "after" mode; "before" mode only captures (for the before/after comparison).
// Fails on any console error, React warning or uncaught exception.
// Usage: node scripts/visual-check/capture-stage46d.mjs light|dark [after|before]   (dev server on BASE)
const B = process.env.BASE ?? "http://localhost:3000";
const SCHEME = process.argv[2] ?? "light";
const MODE = process.argv[3] ?? "after";
const AFTER = MODE === "after";
const DIR = decodeURIComponent(new URL(".", import.meta.url).pathname);
mkdirSync(`${DIR}out/stage-46d`, { recursive: true });
let failures = 0;
const check = (name, actual, expected) => {
  if (!AFTER) return;
  const ok = typeof expected === "function" ? expected(actual) : JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name.padEnd(70)} ${JSON.stringify(actual)}`);
};
const until = async (p, expr, tries = 120, ms = 250) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(ms); } return false; };
const shot = async (p, name) => console.log("      shot", await p.shot(`stage-46d/${MODE}-${SCHEME}-${name}`));
async function rec(p, name, box, fn) {
  const folder = `stage-46d/frames-${MODE}-${SCHEME}-${name}`;
  const n = await p.record(folder, fn);
  const out = `${DIR}out/stage-46d/${MODE}-${SCHEME}-${name}.gif`;
  execFileSync("python3", [`${DIR}make-gif.py`, `${DIR}out/${folder}`, out, ...box.map((v) => String(Math.max(0, Math.round(v)))), "0.6"], { stdio: "pipe" });
  console.log(`      recorded ${name}: ${n} frames → out/stage-46d/${MODE}-${SCHEME}-${name}.gif`);
}

const INTEL = "*api/opportunities/intelligence*";
const dialog = `document.querySelector('[role=dialog][aria-label$=" details"]')`;
const dialogText = `(${dialog}?.innerText ?? '')`;
const loaded = `/Evidence found for|doesn.t classify|couldn.t|not enough detail|Aora couldn/i.test(${dialogText})`;
const reading = `!!${dialog}?.querySelector('[role=status]') && /Aora is reading this opportunity/.test(${dialogText})`;
const tab = (label) => `[...${dialog}.querySelectorAll('[role=tab]')].find(t => t.innerText.trim() === ${JSON.stringify(label)})`;
const revealCount = `${dialog}.querySelectorAll('.motion-reveal').length`;
const openRow = (id) => `[...document.querySelectorAll('main [data-surface=all]')].find(r => r.dataset.opportunity === ${JSON.stringify(id)}).querySelector('[data-open]').click()`;
const drawerBox = [1440 - 660, 0, 660, 900];

await withBrowser(async (p) => {
  const problems = [];
  p.on("Runtime.exceptionThrown", (e) => problems.push("exception: " + (e.exceptionDetails?.exception?.description ?? e.exceptionDetails?.text ?? "").slice(0, 160)));
  p.on("Runtime.consoleAPICalled", (e) => { if (e.type === "error" || (e.type === "warning" && /react|key|act\(|update/i.test(JSON.stringify(e.args)))) problems.push(`${e.type}: ` + JSON.stringify(e.args.map((a) => a.value ?? a.description)).slice(0, 200)); });

  await p.viewport(1440, 900);
  await p.go(B + "/", 600);
  await p.eval(`localStorage.setItem('aora:theme', '${SCHEME}')`);
  const load = async () => { await p.go(B + "/", 800); await until(p, `document.querySelectorAll('main [data-surface=all]').length > 3`); await p.wait(500); };
  await load();

  // Warm the server cache with one real analysis of the first listed role (skipped when already warm).
  const id = await p.eval(`document.querySelector('main [data-surface=all]').dataset.opportunity`);
  await p.eval(openRow(id));
  console.log("      warming analysis for", await p.eval(`document.querySelector('main [data-surface=all] h3').innerText`));
  const warmed = await until(p, loaded, 360, 500);
  console.log("      analysis ready:", warmed);
  await p.press("Escape", "Escape", 27); await p.wait(400);

  // ---- Reading state (Overview + Aora tab) ----
  await load(); // a reload forgets what this page received, so the role reads again
  let hold = await p.holdRequests(INTEL);
  await p.eval(openRow(id));
  await until(p, `${hold.held()} > 0 || ${reading}`, 40, 100);
  await p.wait(700);
  check("reading: status + honest copy shown while Aora reads", await p.eval(reading), true);
  check("reading: no spinner", await p.eval(`!${dialog}.querySelector('.animate-spin')`), true);
  check("reading: one accent line sweeping (2.4s alternate)", await p.eval(`(() => { const s = ${dialog}.querySelector('.aora-reading-sweep'); if (!s) return null; const c = getComputedStyle(s); return [c.animationName, c.animationDuration, c.animationDirection]; })()`), ["aora-reading-sweep", "2.4s", "alternate"]);
  check("reading: state fades in after a beat (120ms delay)", await p.eval(`getComputedStyle(${dialog}.querySelector('.motion-reading-in')).animationDelay`), "0.12s");
  await shot(p, "reading-overview");
  await p.eval(`${tab("Aora")}.click()`); await p.wait(400);
  check("reading: Aora tab shows the same reading state", await p.eval(reading), true);
  await shot(p, "reading-aora");
  await rec(p, "reading-loop", drawerBox, async () => { await p.wait(2600); });

  // ---- Arrival (Overview): header → summary → rows ----
  await p.eval(`${tab("Overview")}.click()`); await p.wait(300);
  await rec(p, "arrival", drawerBox, async () => { await p.wait(150); await hold.release(); await p.wait(900); });
  await until(p, loaded, 40, 100);
  check("arrival: reveal plays on the surface that was reading", await p.eval(revealCount), (n) => n >= 3);
  check("arrival: steps capped at 9 (≤ ~284ms total)", await p.eval(`Math.max(...[...${dialog}.querySelectorAll('.motion-reveal')].map(e => Number(e.style.getPropertyValue('--reveal-step') || 0)))`), (n) => n <= 9);
  check("arrival: each piece lasts --motion-fast (140ms)", await p.eval(`getComputedStyle(${dialog}.querySelector('.motion-reveal')).animationDuration`), "0.14s");
  await p.wait(500);
  await shot(p, "arrived-overview");

  // ---- Tab switch: no replay ----
  await p.eval(`${tab("Aora")}.click()`); await p.wait(250);
  check("tab switch: Aora tab shows results without a reveal", [await p.eval(loaded), await p.eval(revealCount)], [true, 0]);
  await shot(p, "tab-switch-aora");
  await p.eval(`${tab("Overview")}.click()`); await p.wait(250);
  check("tab switch back: Overview without a reveal", await p.eval(revealCount), 0);

  // ---- Reopen: results instantly, no reading state, no network request ----
  await p.press("Escape", "Escape", 27); await p.wait(450);
  const heldBefore = hold.held();
  await p.eval(openRow(id)); await p.wait(120);
  check("reopen: results straight away, no reading state", [await p.eval(loaded), await p.eval(reading)], [true, false]);
  check("reopen: no reveal replayed, no new analysis request", [await p.eval(revealCount), hold.held() - heldBefore], [0, 0]);
  await shot(p, "reopened");
  await hold.stop();
  await p.press("Escape", "Escape", 27); await p.wait(400);

  // ---- Reduced motion: static skeleton, no sweep, no fade, no reveal ----
  await p.reducedMotion("reduce");
  await load();
  hold = await p.holdRequests(INTEL);
  await p.eval(openRow(id));
  await p.wait(700);
  check("reduced: reading state still explains itself", await p.eval(reading), true);
  check("reduced: no sweep line, no fade-in", await p.eval(`[getComputedStyle(${dialog}.querySelector('.aora-reading-sweep')).display, getComputedStyle(${dialog}.querySelector('.motion-reading-in')).animationName]`), ["none", "none"]);
  await shot(p, "reduced-reading");
  await hold.release(); await until(p, loaded, 40, 100); await p.wait(200);
  check("reduced: results appear without animation", await p.eval(`[...${dialog}.querySelectorAll('.motion-reveal')].every(e => getComputedStyle(e).animationName === 'none')`), true);
  await shot(p, "reduced-arrived");
  await hold.stop();
  await p.reducedMotion("no-preference");

  check("no console errors, React warnings or exceptions", problems, []);
  if (!AFTER && problems.length) console.log("      console problems:", problems);
  await p.eval("localStorage.removeItem('aora:theme')");
});

if (AFTER) console.log(`\n${failures === 0 ? "ALL PASS" : `${failures} FAILED`} (${SCHEME})`);
process.exit(failures === 0 ? 0 : 1);
