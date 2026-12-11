import { withBrowser } from "./cdp.mjs";
// Brand pass: new logo, mark-based loaders, illustrated empty states, reworked My experience.
const B = process.env.BASE ?? "http://localhost:3000";
const click = (sel, text) => `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (!el) return 'MISSING'; el.click(); return 'ok'; })()`;
await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go(B + "/evidence", 1500);
  await p.eval("localStorage.clear(); localStorage.setItem('aora:sidebar-collapsed','0')");
  await p.go(B + "/evidence", 3000);
  console.log(await p.shot("brand-1-my-experience"));
  await p.eval(`[...document.querySelectorAll('main button')].find(b => b.innerText.includes('Ledger+')).click()`);
  await p.wait(600);
  console.log(await p.shot("brand-2-drawer-overview"));
  await p.eval(click("[role=dialog] [role=tab]", "Evidence"));
  await p.wait(300);
  console.log(await p.shot("brand-3-drawer-evidence"));
  await p.eval(click("[role=dialog] [role=tab]", "Skills"));
  await p.wait(300);
  console.log(await p.shot("brand-4-drawer-themes"));

  // Loading: Opportunities (captured while discovery runs) and the drawer analysis.
  await p.go(B + "/", 700);
  console.log(await p.shot("brand-5-opportunities-loading"));
  await p.wait(9000);
  await p.eval(click("[role=tab]", "Applied"));
  await p.wait(400);
  console.log(await p.shot("brand-6-opportunities-empty-filter"));
  await p.eval(click("[role=tab]", "All"));
  await p.wait(300);
  await p.eval(`[...document.querySelectorAll('main [role=button]')][3].click()`);
  await p.wait(900);
  console.log(await p.shot("brand-7-drawer-loading"));

  await p.go(B + "/applications", 2500);
  console.log(await p.shot("brand-8-applications-empty"));

  await p.eval("localStorage.setItem('aora:sidebar-collapsed','1')");
  await p.go(B + "/settings", 2000);
  console.log(await p.shot("brand-9-collapsed-rail"));
  await p.eval("localStorage.setItem('aora:sidebar-collapsed','0')");
});
