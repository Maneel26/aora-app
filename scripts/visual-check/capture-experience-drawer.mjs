import { withBrowser } from "./cdp.mjs";
// My experience project drawer (Stage 45b): every project's Overview, plus Ledger+ tabs, in both themes.
// Usage: node scripts/visual-check/capture-experience-drawer.mjs
const B = process.env.BASE ?? "http://localhost:3000";
const openProject = (name) => `(() => { const b = [...document.querySelectorAll('main button[aria-pressed]')].find(e => e.innerText.includes(${JSON.stringify(name)})); if (!b) return 'MISSING'; b.click(); return 'ok'; })()`;
const tab = (label) => `(() => { const t = [...document.querySelectorAll('[role=dialog] [role=tab]')].find(e => e.innerText.trim().startsWith(${JSON.stringify(label)})); t?.click(); return !!t; })()`;
const measure = `(() => {
  const d = document.querySelector('[role=dialog]');
  const body = d.lastElementChild;
  const css = (el) => el ? (() => { const c = getComputedStyle(el); return c.fontSize + "/" + c.fontWeight + (c.lineHeight !== "normal" ? " lh " + c.lineHeight : ""); })() : null;
  const arts = [...d.querySelectorAll('article')];
  const a = arts[0];
  const items = [...d.querySelectorAll('article li')];
  const evidence = items.find((li) => !li.querySelector('svg'))?.querySelector('span.block');
  const outcome = items.find((li) => li.querySelector('svg'))?.querySelector('span.block');
  return {
    drawerWidth: Math.round(d.getBoundingClientRect().width),
    projectTitle: css(d.querySelector('h2')),
    description: css(d.querySelector('h2 + p')),
    sectionHeading: css(d.querySelector('h3')),
    interpretationTitle: css(a?.querySelector('h4')),
    body: css(a?.querySelector('h4 + p')),
    evidenceLabel: css([...(a?.querySelectorAll('p') ?? [])].find((p) => /^Evidence$/.test(p.innerText))),
    evidence: css(evidence),
    outcome: css(outcome),
    provenance: css([...d.querySelectorAll('p')].find((p) => p.innerText.startsWith('Source:'))),
    titleToTitleGap: arts.length > 1 ? Math.round(arts[1].querySelector('h4').getBoundingClientRect().top - a.querySelector('h4').getBoundingClientRect().bottom - (a.getBoundingClientRect().bottom - a.querySelector('h4').getBoundingClientRect().bottom) + (a.getBoundingClientRect().bottom - a.querySelector('h4').getBoundingClientRect().bottom)) : null,
    paddingAroundDivider: a ? getComputedStyle(a).paddingTop + " / " + getComputedStyle(a).paddingBottom : null,
    measureChars: a ? Math.round(a.querySelector('h4 + p').getBoundingClientRect().width / 7) : null,
    bodyOverflowX: body.scrollWidth - body.clientWidth,
    pageOverflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth,
  };
})()`;
const slug = (n) => n.toLowerCase().replace(/[^a-z0-9]+/g, "-");

await withBrowser(async (p) => {
  for (const scheme of ["dark", "light"]) {
    for (const [w, h] of [[1440, 900], [768, 1024], [375, 812]]) {
      await p.viewport(w, h, w < 500);
      await p.go(B + "/evidence", 800);
      await p.eval(`localStorage.setItem('aora:theme', '${scheme}')`);
      await p.go(B + "/evidence", 3000);
      for (const name of ["Ledger+", "GLB Product Shots", "Quiet", "Montech"]) {
        if (w !== 1440 && name !== "Ledger+") continue;
        console.log(name, await p.eval(openProject(name)));
        await p.wait(500);
        console.log(await p.shot(`experience-drawer/${scheme}-${w}-${slug(name)}-overview`), JSON.stringify(await p.eval(measure)));
        if (name === "Ledger+") {
          for (const t of ["Evidence", "Outcomes", "Skills"]) {
            await p.eval(tab(t));
            await p.wait(400);
            console.log(await p.shot(`experience-drawer/${scheme}-${w}-${slug(name)}-${slug(t)}`));
          }
        }
        await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]')?.click()`);
        await p.wait(400);
      }
    }
  }
  await p.eval("localStorage.removeItem('aora:theme')");
});
