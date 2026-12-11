import { withBrowser } from "./cdp.mjs";
// Stage 35: header, 60-day "Older, still open" group, drawer "Verified open" wording (normal + long-running).
await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go("http://localhost:3000/settings", 3000);
  await p.eval(`localStorage.clear(); "ok"`);
  await p.go("http://localhost:3000/", 10000);
  console.log("header:", await p.eval(`[...document.querySelectorAll('main header div')].map(d=>d.innerText).find(t=>/^\\d+ active/.test(t))`));
  console.log("tabs:", await p.eval(`[...document.querySelectorAll('[role=tab]')].map(t=>t.innerText.replace(/\\n/g," ")).join(" | ")`));
  console.log("rows:", await p.eval(`document.querySelectorAll('main [role=button]').length`), "| career-stage titles visible:", await p.eval(`[...document.querySelectorAll('main [role=button]')].filter(r=>/intern|new grad|junior|graduate/i.test(r.innerText)).length`));
  console.log("older toggle:", await p.eval(`[...document.querySelectorAll('main button')].find(b=>/Older, still open/.test(b.innerText))?.innerText`));
  await p.eval(`[...document.querySelectorAll('main [role=button]')].find(r=>/Motorway/.test(r.innerText)).click()`);
  await p.wait(1200);
  console.log("drawer (recent):", await p.eval(`document.querySelector('[role=dialog]').innerText.split('\\n').slice(0,10).join(' | ')`));
  console.log(await p.shot("s35-1-drawer-recent"));
  await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]').click()`);
  await p.eval(`[...document.querySelectorAll('main button')].find(b=>/Older, still open/.test(b.innerText)).click()`);
  await p.wait(400);
  console.log("older note:", await p.eval(`[...document.querySelectorAll('main p')].map(e=>e.innerText).find(t=>/Verified on employer/.test(t))`));
  await p.eval(`[...document.querySelectorAll('main [role=button]')].find(r=>/Lead Product Designer\\nMonzo/.test(r.innerText) && !/Growth/.test(r.innerText)).click()`);
  await p.wait(1200);
  console.log("drawer (Monzo 2025):", await p.eval(`document.querySelector('[role=dialog]').innerText.split('\\n').slice(0,11).join(' | ')`));
  console.log(await p.shot("s35-2-drawer-monzo"));
});
