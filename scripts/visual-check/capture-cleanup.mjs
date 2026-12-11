import { withBrowser } from "./cdp.mjs";
// Final V1 cleanup pass: workspace interactions not covered by functional-check.mjs, then the four
// requested screenshots. Expects functional-check.mjs to have run first (Granola is Interested).
const GRANOLA = "ashby:granola:0897636e-e415-493e-b501-7c610ea72eff";
const RECS = `JSON.parse(localStorage.getItem('aora:opportunity-records:v1')||'{}')`;
const btn = (sel, text) =>
  `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (!el) return 'MISSING ' + ${JSON.stringify(text)}; el.click(); return 'ok'; })()`;
await withBrowser(async (p) => {
  const log = (k, v) => console.log(k.padEnd(48), typeof v === "string" ? v : JSON.stringify(v));
  await p.viewport(1440, 900);

  // Drawer → "Open in Applications" lands in the workspace.
  await p.go("http://localhost:3000/", 9000);
  await p.eval(`[...document.querySelectorAll('main button')].find(b=>/Older, still open/.test(b.innerText))?.click()`);
  await p.wait(300);
  await p.eval(`[...document.querySelectorAll('main [role=button]')].find(r=>r.innerText.includes('Granola')).click()`);
  await p.wait(1500);
  log("drawer header links", await p.eval(`[...document.querySelectorAll('[role=dialog] a')].map(a=>a.innerText.trim()+' → '+new URL(a.href).host+new URL(a.href).pathname.slice(0,30))`));
  // Self-contained: the throwaway profile may not keep localStorage between runs.
  log("I'm interested (setup)", await p.eval(btn("[role=dialog] button", "I'm interested")));
  await p.wait(500);
  log("Open in Applications", await p.eval(btn("[role=dialog] button", "Open in Applications")));
  await p.wait(2500);
  log("  landed", await p.eval("decodeURIComponent(location.pathname)"));

  // Rail: View job description (drawer) and View original listing (external, new tab).
  log("rail back link hidden on desktop", await p.eval(`(() => { const a=[...document.querySelectorAll('main aside a')].find(a=>a.getAttribute('href')==='/applications'); return a ? getComputedStyle(a).display : 'MISSING'; })()`));
  log("View job description", await p.eval(btn("main aside button", "View job description")));
  await p.wait(500);
  log("  description drawer", await p.eval(`(() => { const d=document.querySelector('[role=dialog][aria-label="Job description"]'); return d ? d.innerText.length + ' chars, footer link: ' + !!d.querySelector('a') : 'MISSING'; })()`));
  await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]').click()`);
  await p.wait(300);
  log("View original listing", await p.eval(`(() => { const a=[...document.querySelectorAll('main aside a')].find(a=>a.innerText.includes('View original listing')); return a ? a.target + ' ' + a.href : 'MISSING'; })()`));

  // Questions: Draft (real grounded endpoint) → edit → Save → reload → Copy → Remove.
  await p.eval(btn("[role=tab]", "Questions"));
  await p.wait(300);
  await p.eval(`(() => { const t=document.getElementById('application-question'); const set=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set; set.call(t,'Why do you want to work at Granola?'); t.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  log("Draft answer", await p.eval(btn("main button", "Draft answer")));
  let drafted = false;
  for (let i = 0; i < 40 && !drafted; i++) {
    await p.wait(1500);
    drafted = await p.eval(`!!document.querySelector('textarea[aria-label="Your answer"]')`);
  }
  log("  draft appeared", drafted);
  log("  button now", await p.eval(`[...document.querySelectorAll('main button')].map(b=>b.innerText.trim()).find(t=>/draft/i.test(t))`));
  log("Copy draft", await p.eval(btn("main button", "Copy")));
  await p.wait(400);
  log("  copy result", await p.eval(`/Copied|Couldn.t copy/.exec(document.querySelector('main').innerText)?.[0] ?? 'no feedback'`));
  log("Save answer", await p.eval(btn("main button", "Save answer")));
  await p.wait(300);
  log("  saved in record", await p.eval(`${RECS}[${JSON.stringify(GRANOLA)}].preparation.answers.length`));
  await p.go(await p.eval("location.href"), 4000);
  await p.eval(btn("[role=tab]", "Questions"));
  await p.wait(300);
  log("  saved answer after reload", await p.eval(`document.querySelector('main').innerText.includes('Why do you want to work at Granola?')`));
  await p.eval(`window.scrollTo(0,0)`);

  // Screenshots.
  await p.eval(btn("[role=tab]", "Overview"));
  await p.wait(400);
  console.log(await p.shot("cleanup-4-workspace-overview"));
  log("Remove saved answer", await p.eval(`(() => { document.querySelectorAll('[role=tab]')[2].click(); return 'questions'; })()`));
  await p.wait(300);
  log("  remove", await p.eval(btn("main button", "Remove")));
  await p.wait(300);
  log("  answers after remove", await p.eval(`${RECS}[${JSON.stringify(GRANOLA)}].preparation.answers.length`));

  await p.go("http://localhost:3000/settings", 2500);
  console.log(await p.shot("cleanup-1-settings"));
  await p.go("http://localhost:3000/", 9000);
  console.log(await p.shot("cleanup-2-opportunities"));
  await p.go("http://localhost:3000/applications", 3000);
  console.log(await p.shot("cleanup-3-applications"));
  await p.go("http://localhost:3000/evidence", 2000);
  console.log(await p.shot("cleanup-5-my-experience"));
});
