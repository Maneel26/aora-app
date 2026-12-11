import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { withBrowser } from "./cdp.mjs";
// Stage 47 — Opportunities: "Opportunities" header → New for you → Browse opportunities (Search · Filters ·
// Sort, All / Saved, rows). Records key sequences as GIFs (cdp.mjs screencast → make-gif.py), captures the
// review states A–J, and asserts: structure and copy (no breadcrumb, counts only where useful), the
// toolbar reflowing on its own width when the Filters panel docks, applied-filter tokens, discovery →
// browsing mode (search / filters / Saved hide New), the panel (no page jump, selection styling,
// native semantics), sort, Show more, View all New, keyboard, hit-testing, reduced motion, phones.
// Fails on any check, console error, React warning or uncaught exception. Leaves saved state as found.
// Usage: node scripts/visual-check/capture-stage47-interactions.mjs [light|dark]   (dev server on BASE)
const B = process.env.BASE ?? "http://localhost:3000";
const SCHEME = process.argv[2] ?? "light";
const DIR = decodeURIComponent(new URL(".", import.meta.url).pathname);
mkdirSync(`${DIR}out/stage-47`, { recursive: true });
let failures = 0;
const check = (name, actual, expected) => {
  const ok = typeof expected === "function" ? expected(actual) : JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name.padEnd(72)} ${JSON.stringify(actual)}`);
};
const until = async (p, expr, tries = 120, ms = 250) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(ms); } return false; };
const rect = (p, expr) => p.eval(`(() => { const e = ${expr}; if (!e) return null; const r = e.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, cx: r.x + r.width / 2, cy: r.y + r.height / 2 }; })()`);
const click = async (p, r) => { await p.mouseMove(r.cx, r.cy); await p.mouseDown(r.cx, r.cy); await p.wait(40); await p.mouseUp(r.cx, r.cy); };
async function rec(p, name, box, fn) {
  const folder = `stage-47/frames-${SCHEME}-${name}`;
  const n = await p.record(folder, fn);
  const out = `${DIR}out/stage-47/${SCHEME}-${name}.gif`;
  execFileSync("python3", [`${DIR}make-gif.py`, `${DIR}out/${folder}`, out, ...box.map((v) => String(Math.max(0, Math.round(v)))), "0.6"], { stdio: "pipe" });
  console.log(`      recorded ${name}: ${n} frames → out/stage-47/${SCHEME}-${name}.gif`);
}
const shot = async (p, name) => console.log("      shot", await p.shot(`stage-47/struct-${name}-${SCHEME}`));

const items = (surface) => `[...document.querySelectorAll('main [data-surface=${surface}]')]`;
const item = (surface, i) => `${items(surface)}[${i}]`;
const pressed = (surface) => `${items(surface)}.filter(e => e.querySelector('[data-open]').getAttribute('aria-pressed') === 'true').map(e => e.dataset.opportunity)`;
const roleDialog = `document.querySelector('[role=dialog][aria-label$=" details"]')`;
const roleState = `(() => { const d = ${roleDialog}; if (!d) return 'none'; return d.hidden ? 'hidden' : d.dataset.state; })()`;
const roleTitle = `${roleDialog}?.querySelector('h2')?.innerText`;
const SEARCH = `document.querySelector('main input[aria-label="Search roles or companies"]')`;
const typeSearch = (v) => `(() => { const i = ${SEARCH}; i.focus(); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, ${JSON.stringify(v)}); i.dispatchEvent(new Event('input', { bubbles: true })); })()`;
const filtersButton = `document.querySelector('main [aria-controls=filters-panel]')`;
const sortSelect = `document.querySelector('main select[aria-label="Sort opportunities"]')`;
const tab = (label) => `[...document.querySelectorAll('main section[aria-labelledby=browse-opportunities] [role=tab]')].find(t => t.innerText.trim() === ${JSON.stringify(label)})`;
const tokens = `[...document.querySelectorAll('main [aria-label="Applied filters"] button[aria-label^="Remove filter: "]')].map(b => b.getAttribute('aria-label').replace('Remove filter: ', ''))`;
const resultCount = `(document.querySelector('main section[aria-labelledby=browse-opportunities] [aria-live=polite]')?.innerText.trim() ?? '')`;
const newSection = `document.getElementById('new-for-you')`;
const panelOpt = (label) => `[...document.querySelectorAll('#filters-panel label')].find(l => l.innerText.trim().startsWith(${JSON.stringify(label)}))`;
const viewRoleLabel = (el) => `[...${el}.querySelectorAll('span')].filter(s => s.textContent === 'View role').pop()`;
const scroller = `document.querySelector('main section')`;
const showBrowse = `document.getElementById('browse-opportunities').scrollIntoView({ block: 'start' })`;
const closeDrawer = async (p) => { await p.press("Escape", "Escape", 27); await p.wait(400); };
const records = `JSON.parse(localStorage.getItem('aora:opportunity-records:v1') || '{}')`;
// Search, Filters and Sort never overlap each other and stay inside the browse area.
const toolbarClear = `(() => { const area = document.getElementById('browse-opportunities').closest('section').getBoundingClientRect(); const r = [${SEARCH}, ${filtersButton}, ${sortSelect}.closest('label')].map(e => e.getBoundingClientRect()); const overlap = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; return { overlap: overlap(r[0], r[1]) || overlap(r[0], r[2]) || overlap(r[1], r[2]), inside: r.every(x => x.left >= area.left - 1 && x.right <= area.right + 1), rows: new Set(r.map(x => Math.round(x.top))).size }; })()`;
const hits = `(() => {
  const out = { checked: 0, wrong: [] };
  for (const it of document.querySelectorAll('main [data-opportunity]')) {
    const box = it.getBoundingClientRect();
    if (!it.offsetParent || box.top < 0 || box.bottom > innerHeight || box.right > innerWidth) continue;
    const open = it.querySelector('[data-open]');
    const save = it.querySelector('button[aria-pressed]:not([data-open])');
    const targets = [...it.querySelectorAll('h3, svg, span, p')].filter(e => e !== save && !save?.contains(e) && !e.contains(save) && e.getBoundingClientRect().width > 0 && !e.classList.contains('sr-only'));
    for (const t of targets) {
      const r = t.getBoundingClientRect();
      const x = r.left + r.width / 2, y = r.top + r.height / 2;
      if (x < box.left || x > box.right || y < box.top || y > box.bottom) continue;
      const hit = document.elementFromPoint(x, y);
      out.checked++;
      if (hit !== open && !open.contains(hit)) out.wrong.push(it.dataset.surface + ':' + (t.textContent || t.tagName).trim().slice(0, 18) + '→' + hit?.tagName);
    }
    if (save) { const r = save.getBoundingClientRect(); const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); out.checked++; if (hit !== save && !save.contains(hit)) out.wrong.push(it.dataset.surface + ':Save→' + hit?.tagName); }
  }
  return out;
})()`;

await withBrowser(async (p) => {
  const problems = [];
  p.on("Runtime.exceptionThrown", (e) => problems.push("exception: " + (e.exceptionDetails?.exception?.description ?? e.exceptionDetails?.text ?? "").slice(0, 160)));
  p.on("Runtime.consoleAPICalled", (e) => { if (e.type === "error" || (e.type === "warning" && /react|key|act\(|update/i.test(JSON.stringify(e.args)))) problems.push(`${e.type}: ` + JSON.stringify(e.args.map((a) => a.value ?? a.description)).slice(0, 200)); });

  await p.viewport(1440, 900);
  await p.go(B + "/", 600);
  await p.eval(`localStorage.setItem('aora:theme', '${SCHEME}')`);
  await p.go(B + "/", 800);
  await until(p, `${items("all")}.length > 6`);
  await p.wait(600);

  // ---- A. Default: structure and copy ----
  const newCount = await p.eval(`Number(${newSection}?.closest('section').innerText.match(/View all (\\d+)/)?.[1] ?? 0)`);
  check("A: no breadcrumb / top bar on Opportunities (desktop)", await p.eval(`[...document.querySelectorAll('nav[aria-label=Breadcrumb]')].some(n => n.offsetParent)`), false);
  check("A: header = title · 'Roles matching your search brief' · 'Updated …', no counts", await p.eval(`(() => { const h = document.querySelector('main header'); return [h.querySelector('h1').innerText, /Roles matching your search brief/.test(h.innerText), /^Updated /m.test(h.innerText), /\\d+ (active|new)/.test(h.innerText)]; })()`), ["Opportunities", true, true, false]);
  check("A: New for you shows its count once ('View all N'), not beside the heading", await p.eval(`[${newSection}.innerText.trim(), /\\d+ roles?/.test(${newSection}.closest('section').innerText)]`), ["New for you", false]);
  check("A: 'Browse opportunities' (no 'All opportunities'), no count beside it", await p.eval(`[document.getElementById('browse-opportunities').innerText.trim(), /All opportunities/.test(document.querySelector('main').innerText), ${resultCount}]`), ["Browse opportunities", false, ""]);
  check("A: no permanent quick filters, no segmented switch, no sticky toolbar", await p.eval(`[!!document.querySelector('[aria-label="Quick filters"]'), !!document.querySelector('[role=radiogroup][aria-label="Catalogue view"]'), !!document.querySelector('main .md\\\\:sticky')]`), [false, false, false]);
  check("A: All / Saved tabs without counts", await p.eval(`[...document.querySelectorAll('main section[aria-labelledby=browse-opportunities] [role=tab]')].map(t => t.innerText.trim())`), ["All", "Saved"]);
  check("A: toolbar order (DOM = visual): search, Filters, Sort — one row", await p.eval(`(() => { const s = document.getElementById('browse-opportunities').closest('section'); return [...s.querySelectorAll('input, select, button')].slice(0, 3).map(e => e.getAttribute('aria-label') ?? e.innerText.trim()); })()`), (v) => v[0] === "Search roles or companies" && v[1] === "Filters" && v[2] === "Sort opportunities");
  check("A: search ≈ 55–65% of the browse width; one row", [await p.eval(`Math.round(100 * ${SEARCH}.getBoundingClientRect().width / document.getElementById('browse-opportunities').closest('section').getBoundingClientRect().width)`), await p.eval(toolbarClear)], (v) => v[0] >= 55 && v[0] <= 65 && !v[1].overlap && v[1].rows === 1);
  check("A: first viewport — header, all New cards, Browse heading, toolbar, first result", await p.eval(`[${items("new")}.filter(e => e.offsetParent).every(e => e.getBoundingClientRect().bottom <= 900), ${filtersButton}.getBoundingClientRect().bottom < 900, ${item("all", 0)}.getBoundingClientRect().top < 900]`), [true, true, true]);
  check("A: catalogue age reads '6 days' (not uppercase)", await p.eval(`(() => { const p = [...${item("all", 0)}.querySelectorAll('p')].filter(e => /^(\\d+ days?|Today|Still open|Date not stated)$/.test(e.innerText.trim())).pop(); return [p.innerText, getComputedStyle(p).textTransform]; })()`), (v) => /^(\d+ days?|Today|Still open)$/.test(v[0]) && v[1] === "none");
  check("A: no default native tooltip on role titles", await p.eval(`(() => { const b = ${item("all", 0)}.querySelector('[data-open]'); b.dispatchEvent(new MouseEvent('mouseenter')); return b.title; })()`), "");
  check("A: New cards have no footer divider", await p.eval(`${items("new")}.every(c => [...c.querySelectorAll('*')].every(e => parseFloat(getComputedStyle(e).borderTopWidth) === 0))`), true);
  check("A: hit-test — every part of every visible card opens it; Save hits Save", await p.eval(hits), (v) => v.checked > 15 && v.wrong.length === 0);
  await shot(p, "A-default");

  // New card hover + open (unchanged behaviour).
  const n0 = await rect(p, item("new", 0));
  await rec(p, "A-new-card-hover", [n0.x - 20, n0.y - 20, n0.w * 2 + 60, n0.h + 40], async () => { await p.mouseMove(n0.cx, n0.y - 60); await p.wait(250); await p.mouseMove(n0.cx, n0.cy); await p.wait(500); });
  check("New card hover: 'View role' revealed here only; arrow 3px; card unmoved", [await p.eval(`getComputedStyle(${viewRoleLabel(item("new", 0))}).opacity`), await p.eval(`getComputedStyle(${viewRoleLabel(item("new", 1))}).opacity`), await p.eval(`getComputedStyle(${item("new", 0)}.querySelector('svg.motion-nudge-lg')).translate`), await p.eval(`Math.round(${item("new", 0)}.getBoundingClientRect().y)`)], ["1", "0", "3px", Math.round(n0.y)]);
  const newId = await p.eval(`${item("new", 0)}.dataset.opportunity`);
  await click(p, n0); await p.wait(550);
  check("New card → drawer; only the card is selected", [await p.eval(roleState), await p.eval(roleTitle), await p.eval(pressed("new")), await p.eval(pressed("all"))], ["open", await p.eval(`${item("new", 0)}.querySelector('h3').innerText`), [newId], []]);
  await closeDrawer(p);

  // Row open, focus return, no layout shift.
  await p.eval(showBrowse); await p.wait(400);
  check("hit-test — catalogue rows", await p.eval(hits), (v) => v.checked > 20 && v.wrong.length === 0);
  const a1 = await rect(p, item("all", 1));
  const before = await p.eval(`[...document.querySelectorAll('main [data-opportunity]')].slice(0, 12).map(e => Math.round(e.getBoundingClientRect().y))`);
  await rec(p, "F-all-row-open", [0, 0, 1440, 900], async () => { await p.wait(100); await click(p, { ...a1, cx: a1.x + 160 }); await p.wait(550); });
  const rowId = await p.eval(`${item("all", 1)}.dataset.opportunity`);
  check("row → drawer, only that row selected, no layout shift", [await p.eval(roleState), await p.eval(pressed("all")), await p.eval(`[...document.querySelectorAll('main [data-opportunity]')].slice(0, 12).map(e => Math.round(e.getBoundingClientRect().y))`)], ["open", [rowId], before]);
  await closeDrawer(p);
  check("focus returned to the row", await p.eval(`document.activeElement?.closest?.('[data-opportunity]')?.dataset.opportunity`), rowId);

  // ---- B. Filters panel open: opening alone changes nothing; toolbar reflows on its own width ----
  await p.eval(`${scroller}.scrollTo({ top: 0 })`); await p.wait(300);
  await click(p, await rect(p, filtersButton)); await p.wait(500);
  check("B: opening Filters alone keeps New for you", await p.eval(`!!${newSection}`), true);
  check("B: 1440 + panel — Search/Filters/Sort intact, no overlap", await p.eval(toolbarClear), (v) => !v.overlap && v.inside);
  await shot(p, "B-drawer-open");
  for (const w of [1180, 1024]) {
    await p.viewport(w, 900); await p.wait(400);
    check(`B: ${w} + panel — no overlap; search takes its own row if needed`, await p.eval(toolbarClear), (v) => !v.overlap && v.inside);
    check(`B: ${w} + panel — no horizontal overflow`, await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
    await shot(p, `B-drawer-open-${w}`);
  }
  await p.viewport(1440, 900); await p.wait(400);
  check("B: panel header 'Filters', no count while nothing is applied", await p.eval(`document.querySelector('#filters-panel h2').parentElement.innerText.trim()`), "Filters");

  // Panel: selecting never scrolls the page; selection styling; native semantics.
  const mainTop = await p.eval(`document.querySelector('main').scrollTop`);
  await p.eval(`${panelOpt("London")}.click()`); await p.wait(300);
  check("B: tokens hidden while the panel is open (the panel shows the state)", await p.eval(`!!document.querySelector('main [aria-label="Applied filters"]')`), false);
  check("C: an applied filter → New steps aside (browsing mode)", await p.eval(`!${newSection}`), true);
  await p.eval(`${panelOpt("Past 14 days")}.click()`); await p.wait(300);
  check("B: selecting in the panel never scrolls the page", [await p.eval(`document.querySelector('main').scrollTop`), await p.eval(`document.getElementById('browse-opportunities').getBoundingClientRect().top > 0`)], [mainTop, true]);
  check("B: selected row = violet surface + check; untouched 'Any' defaults stay neutral", await p.eval(`(() => { const rows = [...document.querySelectorAll('#filters-panel label')]; const sel = rows.find(r => r.querySelector('input').checked && !/^Any/.test(r.innerText.trim())); const any = rows.find(r => r.innerText.trim() === 'Any'); return [/bg-accent-soft/.test(sel.className), getComputedStyle(sel.querySelector('svg')).opacity, /bg-accent-soft/.test(any.className)]; })()`), [true, "1", false]);
  check("B: native semantics kept (checkbox groups incl. Listing; radio Posted)", await p.eval(`[!!${panelOpt("Sponsorship offered")}?.querySelector('input[type=checkbox]'), !!${panelOpt("Salary stated")}?.querySelector('input[type=checkbox]'), document.querySelectorAll('#filters-panel input[type=radio]').length >= 6]`), [true, true, true]);
  check("B: header '2 active'; footer 'Show N opportunit…' matches the result count", [await p.eval(`document.querySelector('#filters-panel h2').parentElement.innerText.replace(/\\s+/g, ' ').trim()`), await p.eval(`(() => { const n = Number(${resultCount}.match(/\\d+/)?.[0]); const f = [...document.querySelectorAll('#filters-panel button')].find(b => /^Show \\d+ opportunit/.test(b.innerText.trim())).innerText.trim(); return f === 'Show ' + n + ' opportunit' + (n === 1 ? 'y' : 'ies'); })()`)], ["Filters 2 active", true]);
  await shot(p, "D-drawer-several");
  await p.press("Escape", "Escape", 27); await p.wait(450);

  // ---- C/D. Applied filters, panel closed: Filters count, tokens, contextual result count ----
  check("D: Filters shows its count; tokens list the applied values", [await p.eval(`${filtersButton}.innerText.replace(/\\s+/g, ' ').trim()`), await p.eval(tokens)], ["Filters 2", ["London", "Past 14 days"]]);
  check("D: result count reads 'N results' (never 'N of M active')", await p.eval(resultCount), (v) => /^\d+ results?$/.test(v));
  await shot(p, "D-several-applied");
  await p.eval(`document.querySelector('main button[aria-label="Remove filter: Past 14 days"]').click()`); await p.wait(400);
  check("C: removing a token removes only that value", [await p.eval(tokens), await p.eval(`${filtersButton}.innerText.replace(/\\s+/g, ' ').trim()`)], [["London"], "Filters 1"]);
  await shot(p, "C-one-applied");
  await p.eval(`[...document.querySelectorAll('main [aria-label="Applied filters"] button')].find(b => b.innerText.trim() === 'Clear all').click()`); await p.wait(500);
  check("clear → no tokens, no count, New returns (fading in)", [await p.eval(`!!document.querySelector('main [aria-label="Applied filters"]')`), await p.eval(resultCount), await p.eval(`${newSection}?.closest('section').className.includes('motion-content-in') ?? false`)], [false, "", true]);

  // ---- E/G. Search, no results ----
  await p.eval(`${scroller}.scrollTo({ top: 0 })`); await p.wait(300);
  const company = await p.eval(`${item("all", 3)}.querySelector('h3').parentElement.nextElementSibling.firstChild.textContent.trim()`);
  await rec(p, "E-search", [0, 0, 1440, 900], async () => { await p.wait(200); await p.eval(typeSearch(company.slice(0, 4).toLowerCase())); await p.wait(600); });
  check("E: rows match; New aside; focus stays in search; 'N result(s)'", [await p.eval(`${items("all")}.every(r => r.innerText.toLowerCase().includes(${JSON.stringify(company.slice(0, 4).toLowerCase())}))`), await p.eval(`!${newSection}`), await p.eval(`document.activeElement === ${SEARCH}`), await p.eval(resultCount)], (v) => v[0] && v[1] && v[2] && /^\d+ results?$/.test(v[3]));
  await shot(p, "E-search");
  await p.eval(typeSearch("zzqqxx")); await p.wait(300);
  check("G: no results — simple message + clear action", await p.eval(`/No opportunities found/.test(document.querySelector('main').innerText) && [...document.querySelectorAll('main button')].some(b => b.innerText.trim() === 'Clear search and filters')`), true);
  await shot(p, "G-no-results");
  await p.eval(`[...document.querySelectorAll('main button')].find(b => b.innerText.trim() === 'Clear search and filters').click()`); await p.wait(400);
  check("cleared — 12 rows, New back", [await p.eval(`${items("all")}.length`), await p.eval(`!!${newSection}`)], (v) => v[0] === 12 && v[1]);
  check("⌘K focuses the search", await p.eval(`(() => { document.activeElement?.blur(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', metaKey: true })); return document.activeElement?.getAttribute('aria-label'); })()`), "Search roles or companies");
  await p.eval(`document.activeElement.blur()`);

  // Sort; Show more.
  await p.eval(`(() => { const s = ${sortSelect}; s.value = 'salary'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); await p.wait(300);
  check("sort reads Salary", await p.eval(`${sortSelect}.selectedOptions[0].text`), "Salary");
  await p.eval(`(() => { const s = ${sortSelect}; s.value = 'newest'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`); await p.wait(300);
  await p.eval(`[...document.querySelectorAll('main button')].find(b => /^Show \\d+ more/.test(b.innerText.trim())).scrollIntoView({ block: 'center' })`); await p.wait(300);
  const topBefore = await p.eval(`${scroller}.scrollTop`);
  await click(p, await rect(p, `[...document.querySelectorAll('main button')].find(b => /^Show \\d+ more/.test(b.innerText.trim()))`)); await p.wait(500);
  check("Show more: 24 rows appended; scroll unchanged; new rows enter", [await p.eval(`${items("all")}.length`), await p.eval(`${scroller}.scrollTop`), await p.eval(`${item("all", 12)}.className.includes('motion-content-in')`)], (v) => v[0] === 24 && v[1] === topBefore && v[2]);

  // ---- F. Saved: hides New; All restores it ----
  await p.eval(`${scroller}.scrollTo({ top: 0 })`); await p.wait(300);
  const saveSel = `${item("new", 0)}.querySelector('button[aria-pressed]:not([data-open])')`;
  const savedBefore = await p.eval(`${saveSel}.getAttribute('aria-pressed')`);
  await click(p, await rect(p, saveSel)); await p.wait(400);
  check("save from a New card: saved, drawer not opened, still in New", [await p.eval(`${saveSel}.getAttribute('aria-pressed')`), await p.eval(roleState), await p.eval(`${items("new")}[0].dataset.opportunity`)], [savedBefore === "true" ? "false" : "true", "hidden", newId]);
  await p.eval(`${tab("Saved")}.click()`); await p.wait(500);
  const savedIds = await p.eval(`Object.values(${records}).filter(r => r.saved).map(r => r.opportunity.id)`);
  check("F: Saved lists saved roles only; New steps aside", [await p.eval(`${items("all")}.map(e => e.dataset.opportunity).every(id => ${JSON.stringify(savedIds)}.includes(id))`), await p.eval(`!${newSection}`)], [true, true]);
  await shot(p, "F-saved");
  await p.eval(`${tab("All")}.click()`); await p.wait(400);
  check("F: back to All → New returns", await p.eval(`!!${newSection}`), true);
  if (savedBefore !== "true") { await p.eval(`${scroller}.scrollTo({ top: 0 })`); await p.wait(250); await click(p, await rect(p, saveSel)); await p.wait(300); }
  check("saved state restored", await p.eval(`${records}[${JSON.stringify(newId)}]?.saved ?? false`), savedBefore === "true");

  // View all New → temporary New mode, focus on heading, way back.
  await p.eval(`${scroller}.scrollTo({ top: 0 })`); await p.wait(300);
  await click(p, await rect(p, `[...${newSection}.closest('section').querySelectorAll('button')].find(b => /^View all/.test(b.innerText.trim()))`)); await p.wait(900);
  check("View all New: list = New; New section aside; focus on heading", [await p.eval(`document.getElementById('browse-opportunities').innerText.trim()`), await p.eval(`${items("all")}.length`), await p.eval(`!${newSection}`), await p.eval(`document.activeElement?.id`)], ["New for you", Math.min(12, newCount), true, "browse-opportunities"]);
  await p.eval(`[...document.querySelectorAll('main button')].find(b => b.innerText.trim() === 'Show all opportunities').click()`); await p.wait(400);
  check("'Show all opportunities' → All, New back", [await p.eval(`!!${tab("All")}`), await p.eval(`!!${newSection}`)], [true, true]);

  // Keyboard.
  await p.eval(`${scroller}.scrollTo({ top: 0 })`); await p.wait(300);
  await p.eval(`${item("new", 0)}.querySelector('button[aria-pressed]:not([data-open])').focus()`);
  await p.press("Tab", "Tab", 9);
  check("keyboard: Tab → next card, whole card ringed; Enter opens; Escape returns focus", [await p.eval(`document.activeElement === ${item("new", 1)}.querySelector('[data-open]')`), await p.eval(`getComputedStyle(${item("new", 1)}).outlineStyle`)], [true, "solid"]);
  await p.press("Enter", "Enter", 13); await p.wait(450);
  const opened = await p.eval(roleState);
  await closeDrawer(p);
  check("keyboard: opened, then focus back on the card", [opened, await p.eval(`document.activeElement?.closest?.('[data-opportunity]') === ${item("new", 1)}`)], ["open", true]);

  // Reduced motion.
  await p.reducedMotion("reduce");
  await p.go(B + "/", 800);
  await until(p, `${items("all")}.length > 6`);
  const rn = await rect(p, item("new", 0));
  await p.mouseMove(rn.cx, rn.cy); await p.wait(300);
  check("reduced motion: arrow still; 'View role' reveal has no movement", [await p.eval(`getComputedStyle(${item("new", 0)}.querySelector('svg.motion-nudge-lg')).translate`), await p.eval(`getComputedStyle(${viewRoleLabel(item("new", 0))}).transitionProperty`)], (v) => v[0] === "none" && !/scale|translate/.test(v[1]));
  await p.reducedMotion("no-preference");

  for (const w of [1440, 1180, 1024]) {
    await p.viewport(w, 900); await p.wait(400);
    check(`${w}: no overflow; New 3 across; toolbar intact`, [await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"), await p.eval(`new Set(${items("new")}.filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().y))).size`), await p.eval(toolbarClear)], (v) => v[0] === 0 && v[1] === 1 && !v[2].overlap && v[2].inside);
  }

  // ---- H/I/J. Phones ----
  await p.viewport(375, 812, true);
  await p.touch(true);
  await p.go(B + "/", 800);
  await until(p, `${items("all")}.length > 3`);
  await p.wait(500);
  check("H: header — title, subtitle, then 'Updated …' on its own line", await p.eval(`(() => { const h = document.querySelector('main header'); const sub = [...h.querySelectorAll('p')].find(x => /Roles matching/.test(x.innerText)); const up = [...h.querySelectorAll('p')].find(x => /^Updated/.test(x.innerText)); return up.getBoundingClientRect().top > sub.getBoundingClientRect().bottom - 1; })()`), true);
  check("H: New = two stacked cards; 'View role' always shown on touch", [await p.eval(`${items("new")}.filter(e => e.offsetParent).length`), await p.eval(`getComputedStyle(${viewRoleLabel(item("new", 0))}).opacity`)], [Math.min(2, newCount), "1"]);
  await shot(p, "H-mobile-default");
  await p.eval(showBrowse); await p.wait(400);
  check("H: search full width; Filters + Sort below it, on screen", [await p.eval(`Math.round(${SEARCH}.getBoundingClientRect().width)`), await p.eval(toolbarClear)], (v) => v[0] >= 375 - 40 - 2 && !v[1].overlap && v[1].inside && v[1].rows === 2);
  check("H: no page overflow", await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
  await click(p, await rect(p, filtersButton)); await p.wait(500);
  check("J: phone panel is a full-width modal sheet", [await p.eval(`Math.round(document.querySelector('aside[aria-label=Filters]').getBoundingClientRect().width)`), await p.eval(`document.querySelector('aside[aria-label=Filters]').getBoundingClientRect().left`)], (v) => v[0] >= 360 - 1 && v[1] <= 15 + 1);
  await p.eval(`${panelOpt("London")}.click()`); await p.wait(400);
  await shot(p, "J-mobile-drawer");
  await p.press("Escape", "Escape", 27); await p.wait(450);
  check("I: phone — applied filter hides New, token shown", [await p.eval(`!${newSection}`), await p.eval(tokens)], [true, ["London"]]);
  await p.eval(`window.scrollTo(0, 0)`); await p.wait(300);
  await shot(p, "I-mobile-filter");
  await rec(p, "P-mobile-flow", [0, 0, 375, 812], async () => {
    await p.eval(`${item("all", 0)}.scrollIntoView({ block: 'center' })`); await p.wait(300);
    await click(p, await rect(p, item("all", 0))); await p.wait(600);
  });
  check("phone: row opens the full-screen modal drawer", [await p.eval(roleState), await p.eval(`${roleDialog}.getAttribute('aria-modal')`), await p.eval(`Math.round(${roleDialog}.getBoundingClientRect().width)`)], ["open", "true", 375]);
  await closeDrawer(p);
  await p.touch(false);
  await p.viewport(1440, 900);

  check("no console errors, React warnings or exceptions", problems, []);
  await p.eval("localStorage.removeItem('aora:theme')");
});

console.log(`\n${failures === 0 ? "ALL PASS" : `${failures} FAILED`} (${SCHEME})`);
process.exit(failures === 0 ? 0 : 1);
