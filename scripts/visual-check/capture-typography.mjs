import { withBrowser } from "./cdp.mjs";
// Typography pass: every production surface (and the local authoring sheet) in Light and Dark.
// Usage: node scripts/visual-check/capture-typography.mjs <prefix>   (e.g. "before" / "after")
const B = process.env.BASE ?? "http://localhost:3000";
const P = process.argv[2] ?? "typo";
const click = (sel, text) => `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (!el) return 'MISSING ' + ${JSON.stringify(text)}; el.click(); return 'ok'; })()`;
const until = async (p, expr, tries = 90) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(1000); } return false; };
const overflow = "document.documentElement.scrollWidth - document.documentElement.clientWidth";

await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  for (const scheme of ["light", "dark"]) {
    const s = (n) => `typography/${P}-${scheme}-${n}`;
    await p.go(B + "/", 1000);
    await p.eval(`localStorage.setItem('aora:theme', '${scheme}')`);
    await p.go(B + "/", 1000);
    await until(p, `document.querySelectorAll('main [role=button]').length > 3`);
    console.log(await p.shot(s("01-opportunities")), "overflowX", await p.eval(overflow));

    // Open a role that already has an application record (its analysis is usually cached).
    await p.eval(`(() => { const rows = [...document.querySelectorAll('main [role=button]')]; (rows.find(r => /Interested|Applied/.test(r.innerText)) ?? rows[0]).click(); })()`);
    await until(p, `!!document.querySelector('[role=dialog]') && /Evidence found|couldn|enough detail/.test(document.querySelector('[role=dialog]').innerText)`, 120);
    await p.wait(500);
    console.log(await p.shot(s("02-drawer-overview")));
    await p.eval(click("[role=dialog] [role=tab]", "Aora"));
    await p.wait(700);
    console.log(await p.shot(s("03-drawer-aora")));
    await p.eval(click("[role=dialog] [role=tab]", "Job description"));
    await p.wait(500);
    console.log(await p.shot(s("04-drawer-description")));

    await p.go(B + "/applications", 3500);
    console.log(await p.shot(s("05-applications")), "overflowX", await p.eval(overflow));
    const href = await p.eval(`document.querySelector('main a[href^="/applications/"]')?.getAttribute('href')`);
    if (href) {
      await p.go(B + href, 5000);
      console.log(await p.shot(s("06-workspace-overview")));
      for (const [tab, n] of [["CV", "07-workspace-cv"], ["Interview", "08-workspace-interview"]]) {
        await p.eval(click("main [role=tab]", tab));
        await p.wait(600);
        console.log(await p.shot(s(n)));
      }
      await p.eval(click("main button", "View all"));
      await p.wait(700);
      console.log(await p.shot(s("09-workspace-evidence-drawer")));
    }

    await p.go(B + "/profile", 3000);
    console.log(await p.shot(s("10-search-brief")));
    await p.go(B + "/evidence", 3500);
    console.log(await p.shot(s("11-my-experience")));
    await p.eval(click("main button", "Add project"));
    await p.wait(700);
    console.log(await p.shot(s("12-authoring-add-project")));
    await p.go(B + "/settings", 3000);
    console.log(await p.shot(s("13-settings")));
  }
  await p.eval("localStorage.removeItem('aora:theme')");
});
