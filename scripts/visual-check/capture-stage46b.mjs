import { execFileSync } from "node:child_process";
import { withBrowser } from "./cdp.mjs";
// Stage 46B — tactile motion. Records each interaction sequence (CDP screencast → GIF via make-gif.py),
// asserts the final functional state after every one, then checks reduced-motion + focus behaviour.
// Usage: node scripts/visual-check/capture-stage46b.mjs [light|dark]   (dev server on BASE)
// Output: scripts/visual-check/out/stage-46b/*.gif (gitignored). Exits 1 if any check fails.
const B = process.env.BASE ?? "http://localhost:3000";
const SCHEME = process.argv[2] ?? "light";
const DIR = decodeURIComponent(new URL(".", import.meta.url).pathname);
const until = async (p, expr, tries = 120) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(500); } return false; };
const rect = (p, expr) => p.eval(`(() => { const e = ${expr}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; })()`);
let failures = 0;
const check = (name, actual, expected) => {
  const ok = typeof expected === "function" ? expected(actual) : JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name.padEnd(58)} ${JSON.stringify(actual)}`);
};
// Records `fn`, then writes a GIF cropped to `box` (CSS px — screencast frames are 1x).
async function rec(p, name, box, fn) {
  const folder = `stage-46b/frames-${SCHEME}-${name}`;
  const n = await p.record(folder, fn);
  const b = box.map((v) => Math.max(0, Math.round(v)));
  const out = `${DIR}out/stage-46b/${SCHEME}-${name}.gif`;
  execFileSync("python3", [`${DIR}make-gif.py`, `${DIR}out/${folder}`, out, ...b.map(String), "1"], { stdio: "pipe" });
  console.log(`      recorded ${name}: ${n} frames → out/stage-46b/${SCHEME}-${name}.gif`);
}
const press = async (p, r) => { await p.mouseMove(r.cx, r.cy); await p.mouseDown(r.cx, r.cy); await p.wait(120); await p.mouseUp(r.cx, r.cy); };

await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go(B + "/", 600);
  await p.eval(`localStorage.setItem('aora:theme', '${SCHEME}')`);
  await p.go(B + "/", 1000);
  await until(p, `document.querySelectorAll('main [data-surface=all]').length > 5`); await p.eval(`document.getElementById('browse-opportunities').scrollIntoView({ block: 'start' })`); await p.wait(300);
  await p.wait(800);

  // A. Sidebar hover.
  const navApps = await rect(p, `[...document.querySelectorAll('aside nav a')].find(a => a.innerText.startsWith('Applications'))`);
  const navBrief = await rect(p, `[...document.querySelectorAll('aside nav a')].find(a => a.innerText.startsWith('Search brief'))`);
  await rec(p, "A-sidebar-hover", [0, 60, 240, 340], async () => {
    await p.mouseMove(600, 600); await p.wait(200);
    await p.mouseMove(navApps.cx, navApps.cy); await p.wait(450);
    await p.mouseMove(navBrief.cx, navBrief.cy); await p.wait(450);
    await p.mouseMove(600, 600); await p.wait(350);
  });
  check("A: still on Opportunities, one active nav item", await p.eval(`[location.pathname, document.querySelectorAll('aside a[aria-current=page]').length]`), ["/", 1]);

  // B. Opportunity row hover (chevron nudges 2px, nothing else moves).
  const rows = await p.eval(`[...document.querySelectorAll('main [data-surface=all]')].slice(1, 4).map(r => { const b = r.getBoundingClientRect(); return { cx: b.x + b.width / 2, cy: b.y + b.height / 2, y: b.y, x: b.x, w: b.width, h: b.height }; })`);
  const rowTop = await p.eval(`document.querySelectorAll('main [data-surface=all]')[1].getBoundingClientRect().top`);
  await rec(p, "B-opportunity-row-hover", [rows[0].x - 10, rows[0].y - 10, rows[0].w + 20, rows[0].h * 3 + 20], async () => {
    await p.mouseMove(rows[0].cx, rows[0].y - 40); await p.wait(200);
    await p.mouseMove(rows[0].cx, rows[0].cy); await p.wait(450);
    await p.mouseMove(rows[1].cx, rows[1].cy); await p.wait(450);
    await p.mouseMove(rows[2].cx, rows[2].cy); await p.wait(450);
  });
  check("B: hovered row arrow nudged 3px (Stage 47)", await p.eval(`getComputedStyle(document.querySelectorAll('main [data-surface=all]')[3].querySelector('svg.motion-nudge-lg')).translate`), "3px");
  check("B: rows did not move", await p.eval(`document.querySelectorAll('main [data-surface=all]')[1].getBoundingClientRect().top`), rowTop);
  await p.mouseMove(1200, 880);

  // C. Save (drawer): bookmark pop + Save → Saved cross-fade; then unsave to restore.
  // A role with no application status yet, so "I'm interested" is available for D.
  await p.eval(`(() => { const rows = [...document.querySelectorAll('main [data-surface=all]')]; (rows.find((r, i) => i > 0 && !/Interested|Applied/.test(r.innerText)) ?? rows[2]).querySelector('[data-open]').click(); })()`);
  await until(p, `!!document.querySelector('[role=dialog]')`);
  await p.wait(700);
  const saveSel = `[...document.querySelectorAll('[role=dialog] button')].find(b => /^(Save|Saved)$/.test(b.innerText.trim()))`;
  const savedBefore = await p.eval(`${saveSel}.getAttribute('aria-pressed')`);
  const save = await rect(p, saveSel);
  await rec(p, "C-save", [save.x - 220, save.y - 30, 520, 100], async () => {
    await p.wait(150); await press(p, save); await p.wait(600);
  });
  check("C: Save toggled", await p.eval(`${saveSel}.getAttribute('aria-pressed')`), savedBefore === "true" ? "false" : "true");
  await press(p, save); await p.wait(400);
  check("C: Save restored", await p.eval(`${saveSel}.getAttribute('aria-pressed')`), savedBefore);

  // D. I'm interested → button transforms, Applications count cross-fades.
  const countBefore = await p.eval(`Number([...document.querySelectorAll('aside nav a')].find(a => a.innerText.startsWith('Applications')).innerText.replace(/\\D/g, '') || 0)`);
  const interested = await rect(p, `[...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText.includes("I'm interested"))`);
  if (interested) {
    await rec(p, "D-interested", [0, 60, 1440, 300], async () => {
      await p.wait(150); await press(p, interested); await p.wait(700);
    });
    check("D: drawer now offers Open in Applications", await p.eval(`[...document.querySelectorAll('[role=dialog] a')].some(a => a.innerText.includes('Open in Applications'))`), true);
    check("D: Applications count +1", await p.eval(`Number([...document.querySelectorAll('aside nav a')].find(a => a.innerText.startsWith('Applications')).innerText.replace(/\\D/g, '') || 0)`), countBefore + 1);
  } else console.log("SKIP  D: role already interested");
  await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]').click()`);
  await p.wait(500);

  // E. Browse collection tabs (Stage 47 — All / Saved, Aora's underline tabs): one underline glides.
  await p.eval(`document.getElementById('browse-opportunities').scrollIntoView({ block: 'start' })`); await p.wait(300);
  // Re-measure before each press: Saved puts the page in browsing mode (New for you steps aside), so the tabs move.
  const tabAt = (i) => rect(p, `[...document.querySelectorAll('main section[aria-labelledby=browse-opportunities] [role=tablist] [role=tab]')][${i}]`);
  const tabs0 = await tabAt(0);
  await rec(p, "E-opportunity-tabs", [tabs0.x - 10, tabs0.y - 6, 300, 60], async () => {
    for (const i of [1, 0, 1, 0]) { await press(p, await tabAt(i)); await p.wait(420); }
  });
  check("E: All selected again, single underline", await p.eval(`[document.querySelector('main section[aria-labelledby=browse-opportunities] [role=tablist] [role=tab][aria-selected=true]').innerText.trim(), document.querySelectorAll('main section[aria-labelledby=browse-opportunities] [role=tablist] > span.bg-accent').length]`), ["All", 1]);

  // F. Application workspace tabs.
  await p.go(B + "/applications", 2500);
  const href = await p.eval(`document.querySelector('main a[href^="/applications/"]')?.getAttribute('href')`);
  if (href) {
    await p.go(B + href, 4000);
    const wtabs = await p.eval(`[...document.querySelectorAll('main [role=tablist] [role=tab]')].map(t => { const b = t.getBoundingClientRect(); return { cx: b.x + b.width / 2, cy: b.y + b.height / 2, x: b.x, y: b.y }; })`);
    await rec(p, "F-workspace-tabs", [wtabs[0].x - 10, wtabs[0].y - 10, 820, 420], async () => {
      for (const i of [1, 2, 3, 0]) { await press(p, wtabs[i]); await p.wait(450); }
    });
    check("F: Overview selected again", await p.eval(`document.querySelector('main [role=tab][aria-selected=true]').innerText.trim()`), "Overview");
  } else console.log("SKIP  F: no application");

  // G. My Experience row hover; H. drawer tab switching.
  await p.go(B + "/evidence", 3000);
  const prow = await p.eval(`[...document.querySelectorAll('main button[aria-pressed]')].slice(0, 2).map(r => { const b = r.getBoundingClientRect(); return { cx: b.x + b.width / 2, cy: b.y + b.height / 2, x: b.x, y: b.y, w: b.width, h: b.height }; })`);
  await p.eval(`window.scrollTo(0, 0)`);
  await p.eval(`document.querySelector('main button[aria-pressed]').scrollIntoView({ block: 'center' })`);
  await p.wait(300);
  const prow2 = await p.eval(`[...document.querySelectorAll('main button[aria-pressed]')].slice(0, 2).map(r => { const b = r.getBoundingClientRect(); return { cx: b.x + b.width / 2, cy: b.y + b.height / 2, x: b.x, y: b.y, w: b.width, h: b.height }; })`);
  await rec(p, "G-project-row-hover", [prow2[0].x - 10, prow2[0].y - 10, prow2[0].w + 20, prow2[0].h * 2 + 30], async () => {
    await p.mouseMove(prow2[0].cx, prow2[0].y - 30); await p.wait(200);
    await p.mouseMove(prow2[0].cx, prow2[0].cy); await p.wait(450);
    await p.mouseMove(prow2[1].cx, prow2[1].cy); await p.wait(450);
  });
  check("G: hovered project chevron nudged 3px", await p.eval(`getComputedStyle(document.querySelectorAll('main button[aria-pressed]')[1].querySelector('svg.motion-nudge-lg')).translate`), "3px");
  void prow;
  await press(p, prow2[0]);
  await until(p, `!!document.querySelector('[role=dialog]')`);
  await p.wait(500);
  const dtabs = await p.eval(`[...document.querySelectorAll('[role=dialog] [role=tab]')].map(t => { const b = t.getBoundingClientRect(); return { cx: b.x + b.width / 2, cy: b.y + b.height / 2, x: b.x, y: b.y }; })`);
  await rec(p, "H-experience-drawer-tabs", [dtabs[0].x - 20, dtabs[0].y - 120, 660, 520], async () => {
    for (const i of [1, 2, 3, 0]) { await press(p, dtabs[i]); await p.wait(450); }
  });
  check("H: Overview selected again", await p.eval(`document.querySelector('[role=dialog] [role=tab][aria-selected=true]').innerText.trim()`), "Overview");
  await p.eval(`window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))`);

  // I. Theme segmented control: the tile glides; theme switches instantly; restored after.
  await p.go(B + "/settings", 2500);
  const opts = await p.eval(`[...document.querySelectorAll('[role=radiogroup] [role=radio]')].map(t => { const b = t.getBoundingClientRect(); return { cx: b.x + b.width / 2, cy: b.y + b.height / 2, x: b.x, y: b.y }; })`);
  await rec(p, "I-theme-control", [opts[0].x - 30, opts[0].y - 40, 420, 110], async () => {
    for (const i of [2, 1, SCHEME === "dark" ? 2 : 1]) { await press(p, opts[i]); await p.wait(450); }
  });
  check("I: theme preference back to the run's scheme", await p.eval(`localStorage.getItem('aora:theme')`), SCHEME);

  // J. Search brief: add a role chip, then remove it.
  await p.go(B + "/profile", 2500);
  const chips = `JSON.stringify([...document.querySelectorAll('main button[aria-label^="Remove "]')].map(b => b.getAttribute('aria-label')))`;
  const rolesBefore = await p.eval(chips);
  const input = await rect(p, `document.querySelector('main input[aria-label="Add a role"]')`);
  await rec(p, "J-search-brief-chips", [input.x - 260, input.y - 70, 760, 130], async () => {
    await p.mouseMove(input.cx, input.cy); await p.mouseDown(input.cx, input.cy); await p.mouseUp(input.cx, input.cy);
    await p.eval(`(() => { const i = document.querySelector('main input[aria-label="Add a role"]'); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, 'Design Lead'); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await p.press("Enter", "Enter", 13); await p.wait(500);
    const x = await rect(p, `document.querySelector('main button[aria-label="Remove Design Lead"]')`);
    await press(p, x); await p.wait(500);
  });
  check("J: chips back to what they were", await p.eval(chips), rolesBefore);
  check("J: no chip left behind", await p.eval(`!document.querySelector('main button[aria-label="Remove Design Lead"]')`), true);

  // J2. Re-entry: the same chip added again plays its entrance again; then removed to restore.
  const addRole = async (name) => {
    await p.eval(`(() => { const i = document.querySelector('main input[aria-label="Add a role"]'); i.focus(); const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; set.call(i, ${JSON.stringify(name)}); i.dispatchEvent(new Event('input', { bubbles: true })); })()`);
    await p.press("Enter", "Enter", 13);
  };
  const chipClass = `document.querySelector('main button[aria-label="Remove Design Lead"]')?.parentElement.className ?? ''`;
  await addRole("Design Lead"); await p.wait(60);
  check("J2: first add → entrance", await p.eval(chipClass), (c) => c.includes("motion-chip-in"));
  await p.eval(`document.querySelector('main button[aria-label="Remove Design Lead"]').click()`); await p.wait(40);
  check("J2: remove → exit", await p.eval(chipClass), (c) => c.includes("motion-chip-out"));
  await p.wait(400);
  check("J2: actually removed after the exit", await p.eval(`!document.querySelector('main button[aria-label="Remove Design Lead"]')`), true);
  await addRole("Design Lead"); await p.wait(60);
  check("J2: same chip added again → entrance again", await p.eval(chipClass), (c) => c.includes("motion-chip-in"));
  await p.eval(`document.querySelector('main button[aria-label="Remove Design Lead"]').click()`); await p.wait(400);
  check("J2: chips restored", await p.eval(chips), rolesBefore);

  // (J3 — filter-chip removal during its exit — was retired in Stage 47: the Opportunities toolbar no
  // longer has a removable-chip row; active filters show as pressed quick toggles and the Filters count.)

  // Focus is immediate and obvious (no transitioned outline).
  await p.go(B + "/", 1000);
  await until(p, `!!document.querySelector('[aria-controls=filters-panel]')`); await p.eval(`document.getElementById('browse-opportunities').scrollIntoView({ block: 'start' })`); await p.wait(300);
  await p.press("Tab", "Tab", 9);
  check("focus-visible outline is immediate", await p.eval(`(() => { const c = getComputedStyle(document.activeElement.closest('[data-opportunity]') ?? document.activeElement); return [c.outlineStyle, /outline/.test(c.transitionProperty)]; })()`), ["solid", false]);

  // Press scaling on a real button, normal vs reduced motion.
  const btn = await rect(p, `document.querySelector('[aria-controls=filters-panel]')`);
  await p.mouseMove(btn.cx, btn.cy); await p.mouseDown(btn.cx, btn.cy); await p.wait(150);
  check("press: Filters button compresses to 0.98", await p.eval(`getComputedStyle(document.querySelector('[aria-controls=filters-panel]')).scale`), "0.98");
  await p.mouseUp(btn.cx, btn.cy); await p.wait(200);
  await p.eval(`document.querySelector('[aria-controls=filters-panel]').click()`); // close the panel again
  check("tab indicator animates (180ms)", await p.eval(`getComputedStyle(document.querySelector('main section[aria-labelledby=browse-opportunities] [role=tablist] > span.bg-accent')).transitionDuration.split(',')[0]`), "0.18s");

  await p.reducedMotion("reduce");
  await p.go(B + "/", 1000);
  await until(p, `!!document.querySelector('[aria-controls=filters-panel]')`); await p.eval(`document.getElementById('browse-opportunities').scrollIntoView({ block: 'start' })`); await p.wait(300);
  const b2 = await rect(p, `document.querySelector('[aria-controls=filters-panel]')`);
  await p.mouseMove(b2.cx, b2.cy); await p.mouseDown(b2.cx, b2.cy); await p.wait(150);
  check("reduced motion: no press scaling", await p.eval(`getComputedStyle(document.querySelector('[aria-controls=filters-panel]')).scale`), "none");
  await p.mouseUp(b2.cx, b2.cy); await p.wait(200);
  await p.eval(`document.querySelector('[aria-controls=filters-panel]').click()`);
  const r2 = await rect(p, `document.querySelectorAll('main [data-surface=all]')[1]`);
  await p.mouseMove(r2.cx, r2.cy); await p.wait(300);
  check("reduced motion: chevron does not move", await p.eval(`getComputedStyle(document.querySelectorAll('main [data-surface=all]')[1].querySelector('svg.motion-nudge-lg')).translate`), "none");
  check("reduced motion: tab indicator jumps", await p.eval(`getComputedStyle(document.querySelector('main section[aria-labelledby=browse-opportunities] [role=tablist] > span.bg-accent')).transitionDuration`), (v) => /^0s/.test(v));
  check("reduced motion: tab content has no entrance", await p.eval(`(() => { const e = document.createElement('div'); e.className = 'motion-content-in'; document.body.append(e); const a = getComputedStyle(e).animationName; e.remove(); return a; })()`), "none");
  await p.reducedMotion("no-preference");

  check("no horizontal overflow", await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
  await p.eval("localStorage.removeItem('aora:theme')");
});

console.log(`\n${failures === 0 ? "ALL PASS" : `${failures} FAILED`} (${SCHEME})`);
process.exit(failures === 0 ? 0 : 1);
