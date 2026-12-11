import { readFileSync } from "node:fs";
import { withBrowser } from "./cdp.mjs";
// Global navigation, Settings (sidebar + phone gear + guarded reset), the profile control, My experience
// (public read-only vs local owner authoring — Stage 43), dev-surface protection, Search brief
// persistence and removed placeholders. Every line is an assertion; the script exits 1 on any failure.
//
// The environment is NAMED, never detected, so the check can't adapt itself to whatever it finds:
//   EXPECT=public    BASE=http://localhost:3100 node scripts/visual-check/check-cleanup.mjs   (next start)
//   EXPECT=authoring BASE=http://localhost:3000 node scripts/visual-check/check-cleanup.mjs   (next dev)
// Run AFTER functional-check.mjs and the captures — the reset step at the end wipes the throwaway profile.
const BASE = process.env.BASE ?? "http://localhost:3000";
const EXPECT = process.env.EXPECT ?? (BASE.endsWith(":3000") ? "authoring" : "public");
if (!["public", "authoring"].includes(EXPECT)) throw new Error(`EXPECT must be "public" or "authoring", got ${EXPECT}`);
const PUBLIC = EXPECT === "public";

const RECS = "aora:opportunity-records:v1";
const PREFS = "aora:search-preferences:v1";
const owner = JSON.parse(readFileSync(new URL("../../lib/experience/owner-profile.json", import.meta.url), "utf8"));
const AUTHORING_CONTROL = /Upload CV|Replace CV|Add portfolio|Import a page|Add project|Edit project|Add manually/;
const btn = (sel, text) =>
  `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (!el) return 'MISSING ' + ${JSON.stringify(text)}; el.click(); return 'ok'; })()`;

let failures = 0;
function check(name, actual, expected) {
  const ok = typeof expected === "function" ? expected(actual) : JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name.padEnd(56)} ${typeof actual === "string" ? actual : JSON.stringify(actual)}`);
}

console.log(`check-cleanup — ${BASE} — expecting ${EXPECT.toUpperCase()} environment\n`);

// Dev-only surfaces (incl. the owner's authoring routes): unreachable on a public build. Never called
// in local authoring mode — those routes run paid AI calls and write files.
if (PUBLIC) {
  for (const path of ["/dev/opportunity-analysis", "/dev/evidence-match", "/api/dev/experience/apply", "/api/dev/experience/extract-cv", "/api/dev/experience/import-portfolio"]) {
    for (const method of ["GET", "POST"]) {
      const res = await fetch(BASE + path, { method, redirect: "manual", headers: method === "POST" ? { "content-type": "application/json" } : {}, body: method === "POST" ? "{}" : undefined });
      check(`${method} ${path}`, res.status, 404);
    }
  }
}

await withBrowser(async (p) => {
  await p.viewport(1440, 900);

  // Sidebar navigation — every destination, with its h1 and the active item.
  await p.go(BASE + "/applications", 3000);
  for (const [label, path, section] of [["Opportunities", "/", null], ["Applications", "/applications", "Workspace"], ["Search brief", "/profile", "Personalise"], ["My experience", "/evidence", "Personalise"]]) {
    await p.eval(`[...document.querySelectorAll('aside nav a')].find(a=>a.innerText.trim().startsWith(${JSON.stringify(label)})).click()`);
    await p.wait(label === "Opportunities" ? 6000 : 1500);
    check(`nav → ${label}`, await p.eval(`[location.pathname, document.querySelector('h1')?.innerText, document.querySelector('aside a[aria-current=page]')?.innerText.split('\\n')[0]]`), [path, label, label]);
    if (section) check(`  breadcrumb`, await p.eval(`document.querySelector('nav[aria-label=Breadcrumb]').innerText.replace(/\\s+/g,' ')`), `${section} ${label}`);
  }
  check("Opportunities: no header Search brief link", await p.eval(`![...document.querySelectorAll('main header a')].some(a=>a.innerText.includes('Search brief'))`), true);
  check("Opportunities: no always-true row tags", await p.eval(`!/Direct application|Full description/.test(document.querySelector('main').innerText)`), true);

  // Profile control: "Emmanuel · Demo profile", identity only — not a link, button or menu.
  check("profile control reads Demo profile", await p.eval(`[...document.querySelectorAll('aside *')].some(e=>e.innerText==='Demo profile')`), true);
  check("profile control is not interactive", await p.eval(`(() => { const t=[...document.querySelectorAll('aside *')].find(e=>e.innerText==='Demo profile'); return !t.closest('button,a') && !document.querySelector('[aria-label="Account menu"]'); })()`), true);

  // Settings: a sidebar destination on desktop; the top-bar gear is phone-only.
  check("desktop: no top-bar Settings gear", await p.eval(`document.querySelector('header a[aria-label=Settings]')?.offsetParent == null`), true);
  check("desktop: Settings in the sidebar", await p.eval(`!!document.querySelector('aside a[href="/settings"]')?.offsetParent`), true);
  await p.eval(`document.querySelector('aside a[href="/settings"]').click()`);
  await p.wait(1500);
  check("sidebar → Settings (active)", await p.eval(`[location.pathname, document.querySelector('h1').innerText, document.querySelector('aside a[href="/settings"]').getAttribute('aria-current')]`), ["/settings", "Settings", "page"]);
  check("  only one active sidebar item", await p.eval(`document.querySelectorAll('aside a[aria-current=page]').length`), 1);
  check("breadcrumb on Settings", await p.eval(`document.querySelector('nav[aria-label=Breadcrumb]').innerText.replace(/\\s+/g,' ')`), "Settings");
  check("no placeholder copy", await p.eval(`!/will live here|later stages|coming soon|placeholder/i.test(document.body.innerText)`), true);
  check("Settings sections", await p.eval(`[...document.querySelectorAll('main h2')].map(h=>h.innerText)`), (s) => ["Appearance", "Demo experience", "Your activity", "Reset", "About"].every((h) => s.includes(h)));
  check("Settings → Search brief", await p.eval(btn("main a", "Search brief")), "ok");
  await p.wait(1200);
  check("  landed", await p.eval("location.pathname"), "/profile");
  await p.go(BASE + "/settings", 1500);
  check("Settings → Manage experience", await p.eval(btn("main a", "Manage experience")), "ok");
  await p.wait(1500);
  check("  landed", await p.eval("location.pathname"), "/evidence");

  // My experience — the owner-managed profile (lib/experience/owner-profile.json).
  check("projects listed = owner profile", await p.eval(`document.querySelectorAll('main button[aria-pressed]').length`), owner.projects.length);
  check("Sources: CV / Portfolio / Manual rows", await p.eval(`['CV','Portfolio','Manual'].every(l => [...document.querySelectorAll('main *')].some(e => e.children.length === 0 && e.innerText?.trim() === l))`), true);
  const cv = owner.sources.cv;
  check(`Sources: CV shows ${cv ? "configured CV" : "Not added"}`, await p.eval(`document.querySelector('main').innerText.includes(${JSON.stringify(cv ? cv.label : "Not added")})`), true);
  for (const pf of owner.sources.portfolios) {
    check(`Sources: portfolio ${pf.url}`, await p.eval(`document.querySelector('main').innerText.includes(${JSON.stringify(pf.label ?? pf.url.replace(/^https:\/\/(www\.)?/, "").replace(/\/$/, ""))})`), true);
  }
  const controls = await p.eval(`[...document.querySelectorAll('main button, main a, main input')].map(e => e.innerText || e.getAttribute('aria-label') || e.getAttribute('type') || '').filter(t => ${AUTHORING_CONTROL}.test(t))`);
  const hasFileInput = await p.eval(`!!document.querySelector('main input[type=file], main input[aria-label="Portfolio page URL"], main button[aria-label="Source actions"]')`);
  if (PUBLIC) {
    check("public: read-only intro copy", await p.eval(`document.querySelector('main').innerText.includes('The experience Aora uses to match roles and prepare applications.')`), true);
    check("public: no Add / Upload / Edit controls", controls, []);
    check("public: no upload, URL field or source menus", hasFileInput, false);
  } else {
    // The CV control reads "Replace CV" once CV-sourced experience exists — the same upload control either way.
    check("authoring: add controls present", controls, (c) => c.some((t) => /Upload CV|Replace CV/.test(t)) && c.some((t) => t.includes("Add project")));
    check("authoring: URL field + source menus present", hasFileInput, true);
  }

  // Project drawer: stored analysis + evidence with provenance; Edit only when authoring.
  await p.eval(`document.querySelector('main button[aria-pressed]').click()`);
  await p.wait(600);
  const drawer = await p.eval(`(() => { const d=document.querySelector('[role=dialog]'); const t=d.innerText; return { interpretation: /Aora.s interpretation/i.test(t), evidence: t.includes('Evidence'), provenance: /Manual|CV|Portfolio/.test(t), edit: [...d.querySelectorAll('button')].some(b=>b.innerText.includes('Edit project')) }; })()`);
  check("drawer: interpretation + evidence + provenance", [drawer.interpretation, drawer.evidence, drawer.provenance], [true, true, true]);
  check(`drawer: Edit project ${PUBLIC ? "absent" : "present"}`, drawer.edit, !PUBLIC);
  await p.eval(`document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
  await p.eval(`window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);

  // /saved placeholder is gone.
  await p.go(BASE + "/saved", 2000);
  check("/saved", await p.eval(`/404|could not be found/i.test(document.body.innerText) ? '404' : 'still exists'`), "404");

  // Search brief: an edit persists across reload, then is restored.
  await p.go(BASE + "/profile", 1500);
  const onsite = `[...document.querySelectorAll('main button[aria-pressed]')].find(b=>b.innerText.includes('On-site'))`;
  const before = await p.eval(`${onsite}.getAttribute('aria-pressed')`);
  await p.eval(`${onsite}.click()`);
  await p.go(BASE + "/profile", 1500);
  const after = await p.eval(`${onsite}.getAttribute('aria-pressed')`);
  check("On-site toggle persists across reload", `${before} → ${after}`, before === "true" ? "true → false" : "false → true");
  await p.eval(`${onsite}.click()`);

  // Reset demo activity — Cancel keeps everything; confirming removes only the local activity.
  await p.go(BASE + "/settings", 2000);
  const count = `Object.keys(JSON.parse(localStorage.getItem('${RECS}')||'{}')).length`;
  const recordsBefore = await p.eval(count);
  // Precondition: there is real local activity to reset (the Search brief edit above stored a brief).
  check("brief stored before reset", await p.eval(`localStorage.getItem('${PREFS}') !== null`), true);
  check("open reset", await p.eval(btn("main button", "Reset demo activity")), "ok");
  await p.wait(200);
  check("confirmation shown", await p.eval(`!!document.querySelector('[role=alertdialog]')`), true);
  check("Cancel", await p.eval(btn("main button", "Cancel")), "ok");
  await p.wait(200);
  check("records unchanged after Cancel", await p.eval(count), recordsBefore);
  await p.eval(btn("main button", "Reset demo activity"));
  await p.wait(200);
  check("confirm reset", await p.eval(btn("main button", "Reset activity")), "ok");
  await p.wait(2500);
  check("records after confirm", await p.eval(count), 0);
  check("brief after confirm (defaults)", await p.eval(`localStorage.getItem('${PREFS}')`), null);
  check("sidebar Applications count cleared", await p.eval(`[...document.querySelectorAll('aside nav a')].find(a=>a.innerText.startsWith('Applications')).innerText.replace(/\\s+/g,' ').trim()`), "Applications");
  check("horizontal overflow (desktop)", await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);

  // Phones: no sidebar, so Settings stays reachable from the top-bar gear.
  await p.viewport(375, 812, true);
  await p.go(BASE + "/applications", 3000);
  check("phone: sidebar hidden", await p.eval(`document.querySelector('aside')?.offsetParent == null`), true);
  check("phone: Settings gear visible", await p.eval(`!!document.querySelector('header a[aria-label=Settings]')?.offsetParent`), true);
  await p.eval(`document.querySelector('header a[aria-label=Settings]').click()`);
  await p.wait(1500);
  check("phone: gear → Settings", await p.eval("location.pathname"), "/settings");
  check("horizontal overflow (phone)", await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"), 0);
});

console.log(`\n${failures === 0 ? "ALL PASS" : `${failures} FAILED`} (${EXPECT})`);
process.exit(failures === 0 ? 0 : 1);
