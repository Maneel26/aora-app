import { execFileSync } from "node:child_process";
import { withBrowser } from "./cdp.mjs";
// Stage 46C — spatial continuity & drawer motion. Records sequences A–O as GIFs (cdp.mjs screencast →
// make-gif.py), asserts the functional end state of each, then runs the awkward rapid-interaction
// cases and reduced motion. Fails on any check, any console error or any uncaught exception.
// Usage: node scripts/visual-check/capture-stage46c.mjs [light|dark]   (dev server on BASE)
const B = process.env.BASE ?? "http://localhost:3000";
const SCHEME = process.argv[2] ?? "light";
const DIR = decodeURIComponent(new URL(".", import.meta.url).pathname);
let failures = 0;
const check = (name, actual, expected) => {
  const ok = typeof expected === "function" ? expected(actual) : JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name.padEnd(64)} ${JSON.stringify(actual)}`);
};
const until = async (p, expr, tries = 120, ms = 250) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(ms); } return false; };
const rect = (p, expr) => p.eval(`(() => { const e = ${expr}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; })()`);
const click = async (p, r) => { await p.mouseMove(r.cx, r.cy); await p.mouseDown(r.cx, r.cy); await p.wait(40); await p.mouseUp(r.cx, r.cy); };
// Rows and project cards are clicked on their left part: on desktop an open drawer covers the right.
const left = (r) => (r && r.w > 400 ? { ...r, cx: r.x + 160 } : r);
async function rec(p, name, box, fn) {
  const folder = `stage-46c/frames-${SCHEME}-${name}`;
  const n = await p.record(folder, fn);
  const out = `${DIR}out/stage-46c/${SCHEME}-${name}.gif`;
  execFileSync("python3", [`${DIR}make-gif.py`, `${DIR}out/${folder}`, out, ...box.map((v) => String(Math.max(0, Math.round(v)))), "0.6"], { stdio: "pipe" });
  console.log(`      recorded ${name}: ${n} frames → out/stage-46c/${SCHEME}-${name}.gif`);
}

// Role drawer / rows.
// Stage 47: the catalogue's editorial rows (All opportunities); the open button carries aria-pressed.
const ROWS = `[...document.querySelectorAll('main [data-surface=all]')]`;
const SHOW_CATALOGUE = `document.getElementById('browse-opportunities').scrollIntoView({ block: 'start' })`;
const row = (i) => `${ROWS}[${i}]`;
const roleDialog = `document.querySelector('[role=dialog][aria-label$=" details"]')`;
const roleState = `(() => { const d = ${roleDialog}; if (!d) return 'none'; return d.hidden ? 'hidden' : d.dataset.state; })()`;
const roleTitle = `${roleDialog}?.querySelector('h2')?.innerText`;
const selectedRows = `${ROWS}.filter(r => r.querySelector('[data-open]').getAttribute('aria-pressed') === 'true').map(r => r.querySelector('h3').innerText)`;
const visibleDialogs = `[...document.querySelectorAll('[role=dialog]')].filter(d => !d.hidden).length`;
const focusInRole = `${roleDialog}?.contains(document.activeElement) ?? false`;

await withBrowser(async (p) => {
  const problems = [];
  p.on("Runtime.exceptionThrown", (e) => problems.push("exception: " + (e.exceptionDetails?.exception?.description ?? e.exceptionDetails?.text ?? "").slice(0, 160)));
  p.on("Runtime.consoleAPICalled", (e) => { if (e.type === "error" || (e.type === "warning" && /react|key|act\(|update/i.test(JSON.stringify(e.args)))) problems.push(`${e.type}: ` + JSON.stringify(e.args.map((a) => a.value ?? a.description)).slice(0, 200)); });

  await p.viewport(1440, 900);
  await p.go(B + "/", 600);
  await p.eval(`localStorage.setItem('aora:theme', '${SCHEME}')`);
  await p.go(B + "/", 800);
  await until(p, `${ROWS}.length > 6`); await p.eval(SHOW_CATALOGUE); await p.wait(300);
  await p.wait(600);

  // A. Row → role drawer: the row selects immediately and the shell resolves in.
  const r1 = left(await rect(p, row(1)));
  await rec(p, "A-role-open", [0, 0, 1440, 900], async () => { await p.wait(150); await click(p, r1); await p.wait(500); });
  check("A: drawer open", await p.eval(roleState), "open");
  const t1 = await p.eval(`${row(1)}.querySelector('h3').innerText`);
  check("A: clicked row selected (only it)", await p.eval(selectedRows), [t1]);
  check("A: drawer shows the clicked role", await p.eval(roleTitle), t1);
  check("A: focus moved into the drawer", await p.eval(focusInRole), true);
  check("A: desktop drawer is non-modal", await p.eval(`${roleDialog}.getAttribute('aria-modal')`), "false");

  // C. Role A → Role B with the drawer open: same shell node, no re-entry, selection moves.
  await p.eval(`${roleDialog}.dataset.marker = 'shell'`);
  const r2 = left(await rect(p, row(2)));
  const statesDuringSwitch = [];
  await rec(p, "C-role-switch", [0, 0, 1440, 900], async () => {
    await p.wait(150); await click(p, r2);
    for (let i = 0; i < 6; i++) { statesDuringSwitch.push(await p.eval(roleState)); await p.wait(40); }
    await p.wait(300);
  });
  const t2 = await p.eval(`${row(2)}.querySelector('h3').innerText`);
  check("C: same shell element (no remount)", await p.eval(`${roleDialog}.dataset.marker`), "shell");
  check("C: shell stayed open throughout the switch", statesDuringSwitch, (s) => s.every((x) => x === "open"));
  check("C: content is the new role", await p.eval(roleTitle), t2);
  check("C: selection moved to the new row", await p.eval(selectedRows), [t2]);
  check("C: new role's body starts at the top", await p.eval(`${roleDialog}.querySelector('.overflow-y-auto').scrollTop`), 0);

  // D. A → B → C quickly.
  const r3 = left(await rect(p, row(3))), r4 = left(await rect(p, row(4)));
  await rec(p, "D-role-rapid", [0, 0, 1440, 900], async () => { await click(p, r1); await p.wait(60); await click(p, r3); await p.wait(60); await click(p, r4); await p.wait(450); });
  const t4 = await p.eval(`${row(4)}.querySelector('h3').innerText`);
  check("D: ends on the last role clicked", [await p.eval(roleTitle), await p.eval(selectedRows)], [t4, [t4]]);
  check("D: one drawer, still the same shell", [await p.eval(visibleDialogs), await p.eval(`${roleDialog}.dataset.marker`)], [1, "shell"]);

  // E. Scroll the list with the drawer open.
  await rec(p, "E-role-scroll", [0, 0, 1440, 900], async () => { for (let i = 0; i < 4; i++) { await p.wheel(500, 600, 300); await p.wait(120); } await p.wait(300); });
  check("E: drawer still open, same role, same selection", [await p.eval(roleState), await p.eval(roleTitle), await p.eval(selectedRows)], ["open", t4, [t4]]);
  await p.eval(`document.querySelector('main section.overflow-y-auto, main .overflow-y-auto')?.scrollTo(0, 0)`);
  await p.wait(200);

  // B. Close → exit → selection clears → focus returns to the row.
  const closeBtn = await rect(p, `${roleDialog}.querySelector('button[aria-label=Close]')`);
  await rec(p, "B-role-close", [0, 0, 1440, 900], async () => { await p.wait(150); await click(p, closeBtn); await p.wait(450); });
  check("B: drawer hidden after its exit", await p.eval(roleState), "hidden");
  check("B: closed drawer is inert and hidden from assistive tech", await p.eval(`[${roleDialog}.inert, ${roleDialog}.hidden]`), [true, true]);
  check("B: selection cleared", await p.eval(selectedRows), []);
  check("B: focus returned to the row that opened it", await p.eval(`document.activeElement?.closest?.('[data-opportunity]')?.querySelector('h3')?.innerText ?? document.activeElement?.tagName`), t4);

  // F. Keyboard: focus a row, Enter opens, Escape closes, focus returns.
  await p.eval(`${row(2)}.querySelector('[data-open]').focus()`);
  await rec(p, "F-keyboard-open-escape", [0, 0, 1440, 900], async () => {
    await p.press("Enter", "Enter", 13); await p.wait(450);
    await p.press("Escape", "Escape", 27); await p.wait(450);
  });
  check("F: Escape closed the drawer", await p.eval(roleState), "hidden");
  check("F: focus back on the row", await p.eval(`document.activeElement?.closest?.('[data-opportunity]')?.querySelector('h3')?.innerText`), t2);

  // Interested keeps the drawer open (no auto-close); Save does not affect the drawer.
  await click(p, left(await rect(p, row(5))));
  await until(p, `${roleState} === 'open'`);
  await p.wait(400);
  const saveSel = `[...${roleDialog}.querySelectorAll('button')].find(b => /^(Save|Saved)$/.test(b.innerText.trim()))`;
  const savedBefore = await p.eval(`${saveSel}.getAttribute('aria-pressed')`);
  await p.eval(`${saveSel}.click()`); await p.wait(300);
  check("Save toggles without touching the drawer", [await p.eval(roleState), await p.eval(`${saveSel}.getAttribute('aria-pressed')`)], ["open", savedBefore === "true" ? "false" : "true"]);
  await p.eval(`${saveSel}.click()`); await p.wait(300);
  const interestedBtn = await p.eval(`!![...${roleDialog}.querySelectorAll('button')].find(b => b.innerText.includes("I'm interested"))`);
  if (interestedBtn) {
    await p.eval(`[...${roleDialog}.querySelectorAll('button')].find(b => b.innerText.includes("I'm interested")).click()`); await p.wait(400);
    check("Interested keeps the role open", [await p.eval(roleState), await p.eval(`[...${roleDialog}.querySelectorAll('a')].some(a => a.innerText.includes('Open in Applications'))`)], ["open", true]);
  }
  await p.press("Escape", "Escape", 27); await p.wait(400);

  // M. Filters tool panel open / close: filters unchanged.
  const filtersBtn = await rect(p, `[...document.querySelectorAll('[aria-controls=filters-panel]')].find(b => b.offsetParent)`);
  // Stage 47: Filters sits at the right end of the toolbar, so the docked panel moves it — re-measure before closing.
  const visibleFiltersBtn = `[...document.querySelectorAll('[aria-controls=filters-panel]')].find(b => b.offsetParent)`;
  await rec(p, "M-filters-open-close", [0, 0, 1440, 900], async () => { await click(p, filtersBtn); await p.wait(450); await click(p, await rect(p, visibleFiltersBtn)); await p.wait(400); });
  check("M: filters panel gone after its exit", await p.eval(`!document.querySelector('aside[aria-label=Filters]')`), true);
  check("M: no filters applied", await p.eval(`document.querySelectorAll('main button[aria-label^="Remove filter: "]').length`), 0);

  // ---- Rapid / awkward interactions ----
  const roleOpenClose = async () => { await click(p, left(await rect(p, row(1)))); await p.wait(20); await p.press("Escape", "Escape", 27); };
  await roleOpenClose(); await p.wait(450);
  check("rapid: open then immediately Escape → closed, nothing selected", [await p.eval(roleState), await p.eval(selectedRows)], ["hidden", []]);
  await click(p, left(await rect(p, row(1)))); await p.wait(30); await click(p, left(await rect(p, row(2)))); await p.wait(450);
  check("rapid: A then B before entrance finished → B, one drawer", [await p.eval(roleTitle), await p.eval(visibleDialogs)], [await p.eval(`${row(2)}.querySelector('h3').innerText`), 1]);
  await p.press("Escape", "Escape", 27); await p.press("Escape", "Escape", 27); await p.press("Escape", "Escape", 27); await p.wait(450);
  check("rapid: repeated Escape → cleanly closed", [await p.eval(roleState), await p.eval(selectedRows)], ["hidden", []]);
  await click(p, left(await rect(p, row(1)))); await p.wait(200); await p.press("Escape", "Escape", 27); await p.wait(40); await click(p, left(await rect(p, row(1)))); await p.wait(450);
  check("rapid: close then reopen immediately → open, interactive", [await p.eval(roleState), await p.eval(`${roleDialog}.inert`)], ["open", false]);
  await p.eval(`[...${roleDialog}.querySelectorAll('[role=tab]')][2].click()`);
  check("rapid: tab switch during/after entrance works", await p.eval(`${roleDialog}.querySelector('[role=tab][aria-selected=true]').innerText.trim()`), "Aora");
  await p.viewport(1180, 800); await p.wait(400);
  check("resize while open: still open, underline aligned", [await p.eval(roleState), await p.eval(`(() => { const t = ${roleDialog}.querySelector('[role=tablist]'); const a = t.querySelector('[aria-selected=true]').getBoundingClientRect(); const i = [...t.children].find(c => c.tagName === 'SPAN').getBoundingClientRect(); return Math.round(Math.abs(a.left - i.left)); })()`)], ["open", 0]);
  await p.viewport(1440, 900); await p.wait(300);
  await p.eval(`document.querySelector('aside button[aria-label="Collapse sidebar"]')?.click()`); await p.wait(400);
  check("sidebar collapse while open: drawer unaffected", await p.eval(roleState), "open");
  await p.eval(`document.querySelector('aside button[aria-label="Expand sidebar"]')?.click()`); await p.wait(300);
  await p.eval(`document.documentElement.setAttribute('data-theme', '${SCHEME === "dark" ? "light" : "dark"}')`); await p.wait(200);
  check("theme switch while open: drawer unaffected", await p.eval(roleState), "open");
  await p.eval(`document.documentElement.setAttribute('data-theme', '${SCHEME}')`);
  await p.press("Escape", "Escape", 27); await p.wait(450);
  check("no stuck overlay (no visible scrim, nothing selected)", [await p.eval(`[...document.querySelectorAll('.motion-scrim')].filter(s => !s.hidden && getComputedStyle(s).display !== 'none' && getComputedStyle(s).opacity !== '0').length`), await p.eval(selectedRows)], [0, []]);

  // G/H/I. My Experience: project → drawer, switch project with the drawer open, close.
  await p.go(B + "/evidence", 3000);
  const projects = `[...document.querySelectorAll('main button[aria-pressed]')]`;
  const projDialog = `document.querySelector('[role=dialog]')`;
  const projState = `(${projDialog}?.dataset.state) ?? 'none'`;
  await p.eval(`${projects}[0].scrollIntoView({ block: 'center' })`); await p.wait(250);
  const p0 = left(await rect(p, `${projects}[0]`));
  await rec(p, "G-project-open", [0, 0, 1440, 900], async () => { await p.wait(150); await click(p, p0); await p.wait(500); });
  const name0 = await p.eval(`${projects}[0].querySelector('span.text-item').innerText`);
  check("G: project drawer open on that project, row selected", [await p.eval(projState), await p.eval(`${projDialog}.querySelector('h2').innerText`), await p.eval(`${projects}[0].getAttribute('aria-pressed')`)], ["open", name0, "true"]);
  check("G: detail drawer is non-modal on desktop (no backdrop)", [await p.eval(`${projDialog}.getAttribute('aria-modal')`), await p.eval(`getComputedStyle(document.querySelector('.motion-scrim')).display`)], ["false", "none"]);
  await p.eval(`${projDialog}.dataset.marker = 'shell'`);
  const p1 = left(await rect(p, `${projects}[1]`));
  await rec(p, "H-project-switch", [0, 0, 1440, 900], async () => { await p.wait(150); await click(p, p1); await p.wait(450); });
  const name1 = await p.eval(`${projects}[1].querySelector('span.text-item').innerText`);
  check("H: same shell, new project, selection moved", [await p.eval(`${projDialog}.dataset.marker`), await p.eval(`${projDialog}.querySelector('h2').innerText`), await p.eval(`${projects}.map(b => b.getAttribute('aria-pressed'))`).then((a) => a.indexOf("true"))], ["shell", name1, 1]);
  const pclose = await rect(p, `${projDialog}.querySelector('button[aria-label=Close]')`);
  await rec(p, "I-project-close", [0, 0, 1440, 900], async () => { await p.wait(150); await click(p, pclose); await p.wait(450); });
  check("I: drawer unmounted after exit, selection cleared", [await p.eval(`!!${projDialog}`), await p.eval(`${projects}.some(b => b.getAttribute('aria-pressed') === 'true')`)], [false, false]);
  check("I: focus back on the project row", await p.eval(`document.activeElement?.querySelector?.('span.text-item')?.innerText`), name1);

  // J/K/L. Requirement → evidence drawer, switch requirement, Escape.
  await p.go(B + "/applications", 2500);
  const href = await p.eval(`document.querySelector('main a[href^="/applications/"]')?.getAttribute('href')`);
  if (href) {
    await p.go(B + href, 1000);
    await until(p, `document.querySelectorAll('main button[aria-pressed]').length > 1`, 120, 500);
    const reqs = `[...document.querySelectorAll('main section button[aria-pressed]')]`;
    await p.eval(`${reqs}[0].scrollIntoView({ block: 'center' })`); await p.wait(250);
    const q0 = await rect(p, `${reqs}[0]`);
    const evDialog = `document.querySelector('[role=dialog][aria-label="Requirement evidence"]')`;
    await rec(p, "J-requirement-evidence-open", [0, 0, 1440, 900], async () => { await p.wait(150); await click(p, { ...q0, cx: q0.x + 60 }); await p.wait(500); });
    check("J: evidence drawer open, requirement selected", [await p.eval(`${evDialog}?.dataset.state`), await p.eval(`${reqs}[0].getAttribute('aria-pressed')`)], ["open", "true"]);
    await p.eval(`${evDialog}.dataset.marker = 'shell'`);
    const q1 = await rect(p, `${reqs}[1]`);
    await rec(p, "K-requirement-switch", [0, 0, 1440, 900], async () => { await p.wait(150); await click(p, { ...q1, cx: q1.x + 60 }); await p.wait(500); });
    check("K: same shell, selection moved to the new requirement", [await p.eval(`${evDialog}.dataset.marker`), await p.eval(`${reqs}.map(b => b.getAttribute('aria-pressed')).indexOf('true')`)], ["shell", 1]);
    check("K: drawer highlights the new requirement", await p.eval(`${evDialog}.querySelector('.bg-accent-subtle')?.id ?? null`), (v) => typeof v === "string" && v.startsWith("req-"));
    await p.eval(`${evDialog}.focus()`);
    await rec(p, "L-evidence-escape", [0, 0, 1440, 900], async () => { await p.wait(150); await p.press("Escape", "Escape", 27); await p.wait(450); });
    check("L: unmounted, selection cleared", [await p.eval(`!!${evDialog}`), await p.eval(`${reqs}.some(b => b.getAttribute('aria-pressed') === 'true')`)], [false, false]);
    check("L: focus back on the requirement that opened it", await p.eval(`document.activeElement === ${reqs}[1]`), true);
  } else console.log("SKIP  J–L: no application record");

  // N. Mobile 375: full-screen role drawer, backdrop, modal, close.
  await p.viewport(375, 812, true);
  await p.go(B + "/", 800);
  await until(p, `${ROWS}.length > 3`); await p.eval(`${row(1)}.scrollIntoView({ block: 'center' })`); await p.wait(300);
  await p.wait(400);
  const m1 = await rect(p, row(1));
  await rec(p, "N-mobile-open-close", [0, 0, 375, 812], async () => {
    await p.wait(150); await click(p, m1); await p.wait(500);
    await click(p, await rect(p, `${roleDialog}.querySelector('button[aria-label=Close]')`)); await p.wait(450);
  });
  check("N: closed cleanly on mobile", [await p.eval(roleState), await p.eval(selectedRows)], ["hidden", []]);
  await click(p, m1); await p.wait(450);
  check("N: mobile drawer is modal, full width", [await p.eval(`${roleDialog}.getAttribute('aria-modal')`), await p.eval(`Math.round(${roleDialog}.getBoundingClientRect().width)`)], ["true", 375]);
  check("N: no horizontal overflow", await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
  await p.press("Escape", "Escape", 27); await p.wait(400);
  await p.viewport(1440, 900);

  // O. Reduced motion: no translation, nothing lingers.
  await p.reducedMotion("reduce");
  await p.go(B + "/", 800);
  await until(p, `${ROWS}.length > 6`); await p.eval(SHOW_CATALOGUE); await p.wait(300);
  await click(p, left(await rect(p, row(1)))); await p.wait(120);
  check("O: drawer open without translation", [await p.eval(roleState), await p.eval(`getComputedStyle(${roleDialog}).translate`)], ["open", "none"]);
  await p.press("Escape", "Escape", 27); await p.wait(40);
  check("O: hidden almost immediately (no exit wait)", await p.eval(roleState), "hidden");
  await p.go(B + "/evidence", 2500);
  await click(p, left(await rect(p, `document.querySelector('main button[aria-pressed]')`))); await p.wait(120);
  await p.press("Escape", "Escape", 27); await p.wait(40);
  check("O: project drawer unmounted almost immediately", await p.eval(`!!document.querySelector('[role=dialog]')`), false);
  await p.reducedMotion("no-preference");

  await p.eval("localStorage.removeItem('aora:theme')");
  check("no console errors, React warnings or exceptions", problems, []);
});

console.log(`\n${failures === 0 ? "ALL PASS" : `${failures} FAILED`} (${SCHEME})`);
process.exit(failures === 0 ? 0 : 1);
