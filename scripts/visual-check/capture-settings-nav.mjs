import { withBrowser } from "./cdp.mjs";
// Stage 45: Settings in the sidebar (desktop, both themes, active state), gear only on phones.
const B = process.env.BASE ?? "http://localhost:3000";
const state = `(() => { const side = document.querySelector('aside a[href="/settings"]'); const gear = document.querySelector('header a[aria-label=Settings]'); return { sidebarSettingsVisible: !!side && side.offsetParent != null, sidebarActive: side?.getAttribute('aria-current') ?? null, gearVisible: !!gear && gear.offsetParent != null, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth }; })()`;
await withBrowser(async (p) => {
  for (const scheme of ["light", "dark"]) {
    await p.viewport(1440, 900);
    await p.go(B + "/", 800);
    await p.eval(`localStorage.setItem('aora:theme', '${scheme}')`);
    await p.go(B + "/", 9000);
    console.log(scheme, "opportunities", JSON.stringify(await p.eval(state)), await p.shot(`settings-nav/${scheme}-1-desktop`));
    await p.eval(`document.querySelector('aside a[href="/settings"]').click()`);
    await p.wait(2000);
    console.log(scheme, "settings", JSON.stringify(await p.eval(state)), await p.shot(`settings-nav/${scheme}-2-settings-active`));
    await p.eval(`document.querySelector('aside button[aria-label="Collapse sidebar"]').click()`);
    await p.wait(400);
    console.log(scheme, "collapsed", JSON.stringify(await p.eval(state)), await p.shot(`settings-nav/${scheme}-3-collapsed`));
    await p.eval(`document.querySelector('aside button[aria-label="Expand sidebar"]').click()`);
    await p.viewport(375, 812, true);
    await p.go(B + "/", 6000);
    console.log(scheme, "mobile", JSON.stringify(await p.eval(state)), await p.shot(`settings-nav/${scheme}-4-mobile`));
    await p.eval(`document.querySelector('header a[aria-label=Settings]').click()`);
    await p.wait(2000);
    console.log(scheme, "mobile → settings", await p.eval("location.pathname"), await p.shot(`settings-nav/${scheme}-5-mobile-settings`));
  }
  await p.eval("localStorage.removeItem('aora:theme')");
});
