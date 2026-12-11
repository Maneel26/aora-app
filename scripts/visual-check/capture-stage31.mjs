import { withBrowser } from "./cdp.mjs";
// Stage 31/31B captures at a given width: default feed, filters open, selected role Overview + Aora.
// Usage: node scripts/visual-check/capture-stage31.mjs [width] [height] [prefix]
const [w = 1440, h = 900, prefix = "s31"] = process.argv.slice(2);
await withBrowser(async (p) => {
  await p.viewport(Number(w), Number(h));
  await p.go("http://localhost:3000/", 9000);
  const open = (name) => p.eval(`(() => { const r=[...document.querySelectorAll('main [role=button]')].find(r=>r.innerText.includes(${JSON.stringify(name)})); r?.scrollIntoView({block:'center'}); r?.click(); })()`);
  console.log(await p.shot(`${prefix}-1-default`));
  await p.eval(`document.querySelector('[aria-controls=filters-panel]').click()`);
  await p.wait(400);
  await p.eval(`[...document.querySelectorAll('#filters-panel label')].find(l=>l.innerText.includes('United Kingdom'))?.click()`);
  await p.wait(400);
  console.log(await p.shot(`${prefix}-2-filters`));
  await p.eval(`document.querySelector('[aria-label="Close filters"]').click()`);
  await p.eval(`[...document.querySelectorAll('[aria-label^="Remove filter"]')].forEach(b=>b.click())`);
  await p.wait(300);
  await open("Granola");
  for (let i = 0; i < 40; i++) { if (await p.eval(`!document.body.innerText.includes("Aora is reading")`)) break; await p.wait(1500); }
  console.log(await p.shot(`${prefix}-3-overview`));
  await p.eval(`[...document.querySelectorAll('[role=tab]')].find(b=>b.innerText.trim()==='Aora').click()`);
  await p.wait(800);
  console.log(await p.shot(`${prefix}-4-aora`));
  console.log(await p.eval("JSON.stringify({overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth})"));
});
