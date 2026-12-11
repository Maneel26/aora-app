import { withBrowser } from "./cdp.mjs";
// Stage 37: the one shared list table — Opportunities (default + narrow with Filters open) and Applications.
await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go("http://localhost:3000/", 10000);
  await p.eval(`[...document.querySelectorAll('main [role=button]')][1]?.click()`);
  await p.wait(300);
  await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]')?.click()`);
  await p.wait(400);
  console.log(await p.shot("s37-1-opportunities"));
  await p.go("http://localhost:3000/applications", 4000);
  console.log(await p.shot("s37-2-applications"));
  await p.viewport(1180, 800);
  await p.go("http://localhost:3000/", 10000);
  await p.eval(`document.querySelector('[aria-controls=filters-panel]').click()`);
  await p.wait(400);
  console.log(await p.shot("s37-3-opportunities-filters-1180"));
  console.log("overflowX:", await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"));
});
