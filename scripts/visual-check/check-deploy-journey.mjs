import { withBrowser } from "./cdp.mjs";
// Deployment readiness: the fresh-visitor journey against a PRODUCTION build (`next start`).
// Usage: BASE=http://localhost:PORT node scripts/visual-check/check-deploy-journey.mjs
// Makes real AI calls (one role analysis, one answer draft). Never submits an application.
const B = process.env.BASE ?? "http://localhost:3100";
const RECS = `JSON.parse(localStorage.getItem('aora:opportunity-records:v1')||'{}')`;
const click = (sel, text) => `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (!el) return 'MISSING ' + ${JSON.stringify(text)}; el.click(); return 'ok'; })()`;
const until = async (p, expr, tries = 90) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(1000); } return false; };
const setValue = (sel, value) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto,'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input',{bubbles:true})); return 'ok'; })()`;

await withBrowser(async (p) => {
  const log = (k, v) => console.log(String(k).padEnd(46), typeof v === "string" ? v : JSON.stringify(v));
  await p.viewport(1440, 900);
  // 1. Fresh visitor.
  await p.go(B + "/", 800);
  await p.eval("localStorage.clear(); sessionStorage.clear()");
  log("1  fresh storage", await p.eval("localStorage.length"));

  // 2–3. Search brief neutral defaults.
  await p.go(B + "/profile", 2500);
  log("3  brief summary", await p.eval(`document.querySelector('main').innerText.match(/How Aora reads this[^\\n]*\\n?[^\\n]*/)?.[0].replace(/\\s+/g,' ')`));
  log("3  salary 'Not important' ticked", await p.eval(`document.querySelector('input[type=checkbox]:not([role=switch])').checked`));
  log("3  sponsorship switch off", await p.eval(`!document.querySelector('input[role=switch]').checked`));
  log("3  nothing stored by viewing", await p.eval("localStorage.getItem('aora:search-preferences:v1') === null"));

  // 4–5. Opportunities load.
  await p.go(B + "/", 1000);
  log("5  jobs loaded", await until(p, `document.querySelectorAll('main [role=button]').length > 0`));
  log("5  header", await p.eval(`document.querySelector('main h1').nextElementSibling.innerText`));

  // 6–7. Open a real role, analysis completes.
  await p.eval(`[...document.querySelectorAll('main [role=button]')][2].click()`);
  await p.wait(800);
  log("6  opened", await p.eval(`document.querySelector('[role=dialog] h2').innerText + ' — ' + document.querySelector('[role=dialog] h2').parentElement.parentElement.querySelector('p').innerText`));
  const t0 = Date.now();
  log("7  analysis finished", await until(p, `!document.querySelector('[role=dialog] [role=status]')`, 150));
  log("7  analysis time (s)", String(Math.round((Date.now() - t0) / 1000)));
  log("7  analysis result", await p.eval(`(document.querySelector('[role=dialog]').innerText.match(/Evidence found for \\d+ of \\d+ stated requirements|doesn't classify|couldn't analyse[^\\n]*/)||['?'])[0]`));

  // 8. Interested.
  log("8  I'm interested", await p.eval(click("[role=dialog] button", "I'm interested")));
  await p.wait(500);
  log("8  stored locally as", await p.eval(`Object.values(${RECS}).map(r => r.status).join(',')`));

  // 9–10. Applications → workspace.
  await p.go(B + "/applications", 2500);
  log("9  applications rows", await p.eval(`document.querySelectorAll('main a[href^="/applications/"]').length`));
  await p.eval(`document.querySelector('main a[href^="/applications/"]').click()`);
  // The list page has tabs too — wait for the workspace URL and its panel, not just any tab.
  log("10 workspace ready", await until(p, `location.pathname.startsWith('/applications/') && !document.querySelector('main [role=status]') && /Strongest experience for this role|Things to prepare for|hasn't matched/.test(document.querySelector('main').innerText)`, 120));
  // 11–15. Tabs.
  log("11 Overview", await p.eval(`/Strongest experience for this role|Things to prepare for/.test(document.querySelector('main').innerText)`));
  await p.eval(click("[role=tab]", "CV")); await p.wait(400);
  log("12 CV", await p.eval(`/Relevant experience for this role/.test(document.querySelector('main').innerText)`));
  await p.eval(click("[role=tab]", "Questions")); await p.wait(400);
  await p.eval(setValue("#application-question", "Why do you want this role?"));
  log("14 Draft answer", await p.eval(click("main button", "Draft answer")));
  log("14 draft returned", await until(p, `!!document.querySelector('textarea[aria-label="Your answer"]')`, 90));
  log("14 draft stored? (only on Save)", await p.eval(`Object.values(${RECS})[0].preparation.answers.length`));
  await p.eval(click("[role=tab]", "Interview")); await p.wait(400);
  log("15 Interview", await p.eval(`/Stories to prepare/.test(document.querySelector('main').innerText)`));

  // 16–18. Continue to application → not Applied → confirm flow.
  const href = await p.eval(`[...document.querySelectorAll('a')].find(a => a.innerText.includes('Continue to application'))?.href`);
  log("16 destination host", new URL(href).host);
  await p.eval(`[...document.querySelectorAll('a')].find(a => a.innerText.includes('Continue to application')).click()`);
  await p.wait(800);
  log("17 after opening: status / opened", await p.eval(`(() => { const r = Object.values(${RECS})[0]; return r.status + ' / ' + (r.applicationOpenedAt ? 'recorded' : 'none'); })()`));
  log("18 'Did you submit it?' shown", await p.eval(`document.body.innerText.includes('Did you submit it?')`));
  log("18 Not yet", await p.eval(click("button", "Not yet")));
  await p.wait(200);
  log("18 status after Not yet", await p.eval(`Object.values(${RECS})[0].status`));
  log("18 Submitted it? → mark applied", await p.eval(click("button", "Submitted it?")));
  await p.wait(300);
  log("18 status after confirming", await p.eval(`Object.values(${RECS})[0].status`));
  await p.go(await p.eval("location.href"), 3000);
  log("18 Applied survives reload", await p.eval(`Object.values(${RECS})[0].status`));

  // 19–20. My experience.
  await p.go(B + "/evidence", 2500);
  log("19 demo notice", await p.eval(`document.querySelector('main').innerText.includes("This demo uses Emmanuel's Product Design experience")`));
  log("19 no add controls (public)", await p.eval(`![...document.querySelectorAll('main button')].some(b => /Upload CV|Add project|^Add$/.test(b.innerText.trim()))`));
  log("19 projects", await p.eval(`[...document.querySelectorAll('main button[aria-pressed]')].map(b => b.innerText.split('\\n')[1]).join(', ')`));
  for (const name of ["Ledger+", "GLB Product Shots", "Quiet", "Montech"]) {
    await p.eval(`[...document.querySelectorAll('main button[aria-pressed]')].find(b => b.innerText.includes(${JSON.stringify(name)})).click()`);
    await p.wait(500);
    log(`20 ${name}`, await p.eval(`(() => { const d = document.querySelector('[role=dialog]'); const t = d.innerText; return (t.match(/AORA'S INTERPRETATION/gi)||[]).length + ' interpretations, ' + (t.match(/SUPPORTED BY/gi)||[]).length + ' supported-by, ' + (t.match(/\\bOUTCOMES?\\b/g)||[]).length + ' outcome blocks'; })()`));
    await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]').click()`);
    await p.wait(300);
  }

  // 21–23. Settings reset.
  await p.go(B + "/settings", 2500);
  log("22 Reset demo activity", await p.eval(click("main button", "Reset demo activity")));
  await p.wait(200);
  log("22 confirmation", await p.eval(`document.querySelector('[role=alertdialog]').innerText.replace(/\\s+/g,' ').slice(0,160)`));
  await p.eval(click("main button", "Reset activity"));
  await p.wait(2500);
  log("23 records after reset", await p.eval(`Object.keys(${RECS}).length`));
  log("23 brief after reset", await p.eval(`localStorage.getItem('aora:search-preferences:v1') === null ? 'neutral defaults' : 'custom'`));

  // Corrupted localStorage.
  await p.eval(`localStorage.setItem('aora:opportunity-records:v1', '{not json'); localStorage.setItem('aora:search-preferences:v1', '[1,2,3]')`);
  for (const path of ["/", "/applications", "/profile", "/settings"]) {
    await p.go(B + path, 2500);
    log(`corrupt storage → ${path}`, await p.eval(`document.querySelector('main h1')?.innerText ?? 'NO PAGE'`));
  }
  await p.eval("localStorage.clear()");
  log("horizontal overflow", await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"));
});
