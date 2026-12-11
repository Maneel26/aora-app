import { withBrowser } from "./cdp.mjs";
// Full visual audit: every screen and main state at 1440×900 (dev server). Marks one role Interested.
const B = process.env.BASE ?? "http://localhost:3000";
const click = (sel, text) => `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (!el) return 'MISSING ' + ${JSON.stringify(text)}; el.click(); return 'ok'; })()`;
const until = async (p, expr, tries = 60) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(1500); } return false; };
await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go(B + "/", 1000);
  await p.eval("localStorage.clear()");
  await p.go(B + "/", 1500);
  console.log(await p.shot("audit-00-opportunities-loading"));
  await until(p, `document.querySelectorAll('main [role=button]').length > 0`);
  await p.wait(500);
  console.log(await p.shot("audit-01-opportunities"));
  await p.eval(click("main button", "Filters"));
  await p.wait(400);
  console.log(await p.shot("audit-02-filters"));
  await p.eval(`document.querySelector('aside button[aria-label="Close filters"]')?.click()`);
  await p.eval(`[...document.querySelectorAll('main [role=button]')][0].click()`);
  await until(p, `!document.querySelector('[role=dialog] [role=status]')`);
  await p.wait(500);
  console.log(await p.shot("audit-03-drawer-overview"));
  await p.eval(click("[role=dialog] [role=tab]", "Job description")); await p.wait(300);
  console.log(await p.shot("audit-04-drawer-description"));
  await p.eval(click("[role=dialog] [role=tab]", "Aora")); await p.wait(300);
  console.log(await p.shot("audit-05-drawer-aora"));
  console.log("interested:", await p.eval(click("[role=dialog] button", "I'm interested")));
  await p.wait(500);
  await p.go(B + "/applications", 2500);
  console.log(await p.shot("audit-06-applications"));
  await p.eval(`document.querySelector('main a[href^="/applications/"]').click()`);
  await until(p, `!document.querySelector('main [role=status]') && !!document.querySelector('[role=tab]')`);
  await p.wait(800);
  console.log(await p.shot("audit-07-workspace-overview"));
  for (const [t, n] of [["CV", "08-workspace-cv"], ["Questions", "09-workspace-questions"], ["Interview", "10-workspace-interview"]]) {
    await p.eval(click("[role=tab]", t)); await p.wait(400);
    console.log(await p.shot("audit-" + n));
  }
  await p.go(B + "/profile", 2000); console.log(await p.shot("audit-11-search-brief"));
  await p.go(B + "/evidence", 2000); console.log(await p.shot("audit-12-my-experience", { fullHeight: 1440 }));
  await p.go(B + "/settings", 2000); console.log(await p.shot("audit-13-settings", { fullHeight: 1440 }));
  await p.viewport(390, 844, true);
  await p.go(B + "/", 1500); await until(p, `document.querySelectorAll('main [role=button]').length > 0`); console.log(await p.shot("audit-14-mobile-opportunities"));
  await p.go(B + "/applications", 2500); console.log(await p.shot("audit-15-mobile-applications"));
});
