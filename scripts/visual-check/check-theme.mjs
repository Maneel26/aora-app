import { withBrowser } from "./cdp.mjs";
// Stage 44 appearance checks against a PRODUCTION build: System / Light / Dark, live OS switching,
// persistence, first-paint theme, and every production screen captured in both themes.
// Usage: BASE=http://localhost:3100 node scripts/visual-check/check-theme.mjs
const B = process.env.BASE ?? "http://localhost:3100";
const bg = `getComputedStyle(document.body).backgroundColor`;
const LIGHT_BG = "rgb(241, 242, 245)";
const DARK_BG = "rgb(13, 15, 20)";
const mode = (v) => (v === LIGHT_BG ? "light" : v === DARK_BG ? "dark" : `other(${v})`);
const radio = (label) => `(() => { const b = [...document.querySelectorAll('[role=radiogroup][aria-label=Appearance] [role=radio]')].find(e => e.innerText.trim() === ${JSON.stringify(label)}); if (!b) return 'MISSING'; b.click(); return 'ok'; })()`;
const selected = `[...document.querySelectorAll('[role=radiogroup][aria-label=Appearance] [role=radio]')].find(e => e.getAttribute('aria-checked') === 'true')?.innerText.trim()`;
const until = async (p, expr, tries = 60) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(1000); } return false; };

await withBrowser(async (p) => {
  const log = (k, v) => console.log(String(k).padEnd(52), typeof v === "string" ? v : JSON.stringify(v));
  await p.viewport(1440, 900);
  // Record the theme at the moment <body> first exists — before any paint.
  await p.addInitScript(`new MutationObserver((m, o) => { if (document.body) { window.__firstBody = { theme: document.documentElement.getAttribute('data-theme') || 'system', bg: getComputedStyle(document.documentElement).getPropertyValue('--color-app').trim() }; o.disconnect(); } }).observe(document, { childList: true, subtree: true });`);

  await p.colorScheme("light");
  await p.go(B + "/settings", 1000);
  await p.eval("localStorage.clear()");
  await p.go(B + "/settings", 2000);
  log("1  fresh visitor: selected option", await p.eval(selected));
  log("1  stored preference", await p.eval(`localStorage.getItem('aora:theme') ?? '(none — System)'`));
  log("2  OS light + System → renders", mode(await p.eval(bg)));
  await p.colorScheme("dark");
  await p.go(B + "/settings", 2000);
  log("3  OS dark + System → renders", mode(await p.eval(bg)));
  await p.colorScheme("light");
  await p.wait(300);
  log("4  OS switched to light while open → renders", mode(await p.eval(bg)));
  await p.colorScheme("dark");
  await p.wait(300);
  log("4  OS switched back to dark while open → renders", mode(await p.eval(bg)));

  log("5  choose Light", await p.eval(radio("Light")));
  await p.wait(200);
  log("5  Light with OS dark → renders", mode(await p.eval(bg)));
  await p.go(B + "/settings", 2000);
  log("8  Light survives refresh → renders / selected", `${mode(await p.eval(bg))} / ${await p.eval(selected)}`);
  log("9  first paint (at <body>) with Light stored", await p.eval(`JSON.stringify(window.__firstBody)`));

  await p.colorScheme("light");
  log("6  choose Dark", await p.eval(radio("Dark")));
  await p.wait(200);
  log("6  Dark with OS light → renders", mode(await p.eval(bg)));
  await p.go(B + "/", 1500);
  log("8  Dark survives navigation+refresh → renders", mode(await p.eval(bg)));
  log("9  first paint (at <body>) with Dark stored", await p.eval(`JSON.stringify(window.__firstBody)`));

  await p.go(B + "/settings", 1500);
  log("7  choose System", await p.eval(radio("System")));
  await p.wait(200);
  log("7  override cleared", await p.eval(`localStorage.getItem('aora:theme') === null && !document.documentElement.hasAttribute('data-theme')`));
  log("7  System + OS light → renders", mode(await p.eval(bg)));
  await p.colorScheme("dark");
  await p.wait(300);
  log("7  System + OS dark (live) → renders", mode(await p.eval(bg)));

  // Reset demo activity never touches appearance.
  await p.eval(radio("Dark"));
  await p.eval(`[...document.querySelectorAll('main button')].find(b => b.innerText.startsWith('Reset demo activity')).click()`);
  await p.wait(200);
  await p.eval(`[...document.querySelectorAll('main button')].find(b => b.innerText.startsWith('Reset activity')).click()`);
  await p.wait(2500);
  log("Reset demo activity keeps appearance", await p.eval(`localStorage.getItem('aora:theme')`));

  // 10. Every production screen in both themes.
  for (const scheme of ["light", "dark"]) {
    await p.go(B + "/settings", 1500);
    await p.eval(radio(scheme === "light" ? "Light" : "Dark"));
    await p.go(B + "/", 1000);
    console.log(await p.shot(`theme-${scheme}-00-opportunities-loading`));
    await until(p, `document.querySelectorAll('main [role=button]').length > 0`);
    await p.wait(600);
    console.log(await p.shot(`theme-${scheme}-01-opportunities`));
    await p.eval(`[...document.querySelectorAll('main button')].find(b => b.innerText.trim().startsWith('Filters'))?.click()`);
    await p.wait(400);
    console.log(await p.shot(`theme-${scheme}-02-filters`));
    await p.eval(`document.querySelector('aside button[aria-label="Close filters"]')?.click()`);
    await p.eval(`[...document.querySelectorAll('main [role=button]')][2].click()`);
    await p.wait(900);
    console.log(await p.shot(`theme-${scheme}-03-drawer-loading`));
    await until(p, `!document.querySelector('[role=dialog] [role=status]')`, 120);
    await p.wait(400);
    console.log(await p.shot(`theme-${scheme}-04-drawer-overview`));
    await p.eval(`[...document.querySelectorAll('[role=dialog] [role=tab]')].find(t => t.innerText.startsWith('Aora')).click()`);
    await p.wait(300);
    console.log(await p.shot(`theme-${scheme}-05-drawer-aora`));
    if (scheme === "light") {
      await p.eval(`[...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText.includes("I'm interested"))?.click()`);
      await p.wait(400);
    }
    await p.eval(`[...document.querySelectorAll('main [role=tab]')].find(t => t.innerText.startsWith('Applied'))?.click()`);
    await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]')?.click()`);
    await p.wait(400);
    console.log(await p.shot(`theme-${scheme}-06-empty-state`));
    await p.go(B + "/applications", 2500);
    console.log(await p.shot(`theme-${scheme}-07-applications`));
    await p.eval(`document.querySelector('main a[href^="/applications/"]')?.click()`);
    await until(p, `location.pathname.startsWith('/applications/') && /Strongest experience|Things to prepare/.test(document.querySelector('main').innerText)`, 120);
    await p.wait(500);
    console.log(await p.shot(`theme-${scheme}-08-workspace-overview`));
    for (const [tab, n] of [["CV", "09-workspace-cv"], ["Questions", "10-workspace-questions"], ["Interview", "11-workspace-interview"]]) {
      await p.eval(`[...document.querySelectorAll('[role=tab]')].find(t => t.innerText.startsWith(${JSON.stringify(tab)})).click()`);
      await p.wait(400);
      console.log(await p.shot(`theme-${scheme}-${n}`));
    }
    await p.eval(`[...document.querySelectorAll('button')].find(b => /View all .*requirement evidence/.test(b.innerText))?.click()`);
    await p.eval(`[...document.querySelectorAll('[role=tab]')].find(t => t.innerText.startsWith('Overview')).click()`);
    await p.wait(300);
    await p.eval(`[...document.querySelectorAll('button')].find(b => /View all .*requirement evidence/.test(b.innerText))?.click()`);
    await p.wait(500);
    console.log(await p.shot(`theme-${scheme}-12-evidence-drawer`));
    await p.go(B + "/profile", 2000);
    console.log(await p.shot(`theme-${scheme}-13-search-brief`));
    await p.go(B + "/evidence", 2000);
    console.log(await p.shot(`theme-${scheme}-14-my-experience`));
    await p.eval(`document.querySelector('main button[aria-pressed]').click()`);
    await p.wait(500);
    console.log(await p.shot(`theme-${scheme}-15-experience-drawer`));
    await p.go(B + "/settings", 2000);
    console.log(await p.shot(`theme-${scheme}-16-settings`));
    await p.viewport(390, 844, true);
    await p.go(B + "/applications", 2500);
    console.log(await p.shot(`theme-${scheme}-17-mobile`));
    await p.viewport(1440, 900);
  }
  await p.eval("localStorage.clear()");
});
