import { withBrowser } from "./cdp.mjs";
// Stage 46A: same-size (1440×900) before/after captures + rendered measurements.
// Usage: node scripts/visual-check/capture-stage46a.mjs before|after
const B = process.env.BASE ?? "http://localhost:3000";
const P = process.argv[2] ?? "after";
const until = async (p, expr, tries = 120) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(1000); } return false; };
const theme = async (p, scheme, path, wait = 3000) => {
  await p.go(B + path, 600);
  await p.eval(`localStorage.setItem('aora:theme', '${scheme}')`);
  await p.go(B + path, wait);
};
const metrics = `(() => {
  const css = (e) => { if (!e) return null; const c = getComputedStyle(e); return c.fontSize + '/' + c.fontWeight + ' lh ' + c.lineHeight; };
  const nav = [...document.querySelectorAll('aside nav a')];
  const labels = [...document.querySelectorAll('aside nav p')];
  const rows = [...document.querySelectorAll('main [role=button][aria-pressed]')];
  const vh = window.innerHeight;
  const logo = document.querySelector('aside')?.firstElementChild?.getBoundingClientRect();
  const r = (e) => e.getBoundingClientRect();
  return {
    navRowHeight: nav[0] ? Math.round(r(nav[0]).height) : null,
    navType: css(nav[0]?.querySelector('span') ?? nav[0]),
    groupLabel: css(labels[0]),
    logoToFirstLabel: labels[0] && logo ? Math.round(r(labels[0]).top - logo.bottom) : null,
    labelToFirstItem: labels[0] && nav[0] ? Math.round(r(nav[0]).top - r(labels[0]).bottom) : null,
    groupGap: labels[1] && nav[1] ? Math.round(r(labels[1]).top - r(nav[1]).bottom) : null,
    pageTitle: css(document.querySelector('main h1')),
    jobTitle: css(rows[0]?.querySelector('h3')),
    rowSecondary: css(rows[0]?.querySelector('h3')?.parentElement?.nextElementSibling?.firstElementChild),
    rowHeight: rows[0] ? Math.round(r(rows[0]).height) : null,
    opportunitiesFullyVisible: rows.filter((x) => r(x).bottom <= vh && r(x).top >= 0).length,
    opportunitiesPartlyVisible: rows.filter((x) => r(x).top < vh && r(x).bottom > 0).length,
    overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
})()`;
const drawerMetrics = `(() => {
  const css = (e) => { if (!e) return null; const c = getComputedStyle(e); return c.fontSize + '/' + c.fontWeight + ' lh ' + c.lineHeight; };
  const d = document.querySelector('[role=dialog]'); if (!d) return null;
  return { width: Math.round(d.getBoundingClientRect().width), roleTitle: css(d.querySelector('h2')), company: css(d.querySelector('h2')?.closest('div')?.parentElement?.querySelector('p')) };
})()`;

await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  const out = (n) => `stage-46a/${P}-${n}`;

  // 1/2 Opportunities — Light.
  await theme(p, "light", "/", 1000);
  await until(p, `document.querySelectorAll('main [role=button][aria-pressed]').length > 5`);
  await p.wait(800);
  console.log("opportunities light", JSON.stringify(await p.eval(metrics)), await p.shot(out("1-opportunities-light")));

  // 3/4 Opportunities + role drawer — Dark. Open the first role; ensure it has an application record
  // (I'm interested) so the workspace capture below always has the same role.
  await theme(p, "dark", "/", 1000);
  await until(p, `document.querySelectorAll('main [role=button][aria-pressed]').length > 5`);
  await p.eval(`document.querySelector('main [role=button][aria-pressed]').click()`);
  await until(p, `!!document.querySelector('[role=dialog]') && /Evidence found|couldn|enough detail/.test(document.querySelector('[role=dialog]').innerText)`, 150);
  await p.eval(`(() => { const b = [...document.querySelectorAll('[role=dialog] button')].find(x => x.innerText.includes("I'm interested")); b?.click(); })()`);
  await p.wait(1200);
  console.log("drawer dark", JSON.stringify(await p.eval(drawerMetrics)), await p.shot(out("2-opportunities-drawer-dark")));

  // 5/6 Application workspace — Dark.
  await p.go(B + "/applications", 3000);
  const href = await p.eval(`document.querySelector('main a[href^="/applications/"]')?.getAttribute('href')`);
  await p.go(B + href, 6000);
  console.log("workspace dark", JSON.stringify(await p.eval(`(() => { const c = (e) => e && (getComputedStyle(e).fontSize + '/' + getComputedStyle(e).fontWeight); return { roleTitle: c(document.querySelector('main h1')), sectionTitle: c(document.querySelector('main h2')) }; })()`)), await p.shot(out("3-workspace-dark")));

  // 7 My experience — Light; 8 Settings — Dark; plus Search brief both for review.
  await theme(p, "light", "/evidence", 3000);
  console.log("my experience light", await p.shot(out("4-my-experience-light")));
  await theme(p, "dark", "/settings", 3000);
  console.log("settings dark", await p.shot(out("5-settings-dark")));
  await theme(p, "light", "/profile", 3000);
  console.log("search brief light", await p.shot(out("6-search-brief-light")));
  await theme(p, "dark", "/evidence", 3000);
  await p.eval(`document.querySelector('main button[aria-pressed]')?.click()`);
  await p.wait(700);
  console.log("experience drawer dark", await p.shot(out("7-experience-drawer-dark")));
  await p.eval("localStorage.removeItem('aora:theme')");
});
