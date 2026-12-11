import { withBrowser } from "./cdp.mjs";
// Stage 44 follow-up: scrollbar chrome hidden on Aora's scroll areas, scrolling intact (wheel, keyboard,
// programmatic), no width shift, destructive buttons red — in Light and Dark. Captures the main screens.
// Usage: BASE=http://localhost:3000 node scripts/visual-check/check-scroll-areas.mjs   (dev server: includes authoring sheets)
const B = process.env.BASE ?? "http://localhost:3000";
const click = (sel, text) => `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (!el) return 'MISSING'; el.click(); return 'ok'; })()`;
const until = async (p, expr, tries = 90) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(1000); } return false; };
const chrome = `JSON.stringify([...document.querySelectorAll('.scroll-area')].filter(e => e.scrollHeight > e.clientHeight || e.scrollWidth > e.clientWidth).map(e => ({ w: getComputedStyle(e).scrollbarWidth, gutter: e.offsetWidth - e.clientWidth - parseFloat(getComputedStyle(e).borderLeftWidth) - parseFloat(getComputedStyle(e).borderRightWidth) })))`;
await withBrowser(async (p) => {
  const log = (k, v) => console.log(String(k).padEnd(50), typeof v === "string" ? v : JSON.stringify(v));
  await p.viewport(1440, 900);
  for (const scheme of ["light", "dark"]) {
    console.log(`\n=== ${scheme}`);
    await p.go(B + "/settings", 1200);
    await p.eval(`localStorage.setItem('aora:theme', '${scheme}')`);
    await p.go(B + "/", 1500);
    await until(p, `document.querySelectorAll('main [role=button]').length > 0`);
    await p.wait(500);
    const sec = `document.querySelector('main section.scroll-area')`;
    log("Opportunities: scrollable areas (scrollbar-width, gutter px)", await p.eval(chrome));
    const w0 = await p.eval(`${sec}.clientWidth`);
    await p.wheel(700, 500, 600);
    await p.wait(400);
    log("wheel scroll → scrollTop", await p.eval(`${sec}.scrollTop`));
    await p.eval(`${sec}.scrollTo(0, 0)`);
    await p.eval(`${sec}.tabIndex = -1; ${sec}.focus()`);
    await p.press("PageDown", "PageDown", 34);
    await p.wait(400);
    log("keyboard PageDown → scrollTop", await p.eval(`${sec}.scrollTop`));
    await p.eval(`${sec}.scrollTo({ top: 300 })`);
    log("programmatic scrollTo(300) → scrollTop", await p.eval(`${sec}.scrollTop`));
    await p.eval(`${sec}.scrollTo(0, 0)`);
    console.log(await p.shot(`scroll-${scheme}-1-opportunities`));
    await p.eval(click("main button", "Filters"));
    await p.wait(400);
    const w1 = await p.eval(`${sec}.clientWidth`);
    log("filters open: panel scroll areas", await p.eval(chrome));
    log("list width shrinks only by the panel (px)", `${w0} → ${w1} (panel ${await p.eval(`document.querySelector('aside[aria-label=Filters]').offsetWidth`)})`);
    await p.eval(`document.querySelector('aside[aria-label=Filters]').querySelector('.scroll-area').scrollTo({ top: 400 })`);
    log("filters panel scrolls", await p.eval(`document.querySelector('aside[aria-label=Filters] .scroll-area').scrollTop > 0`));
    console.log(await p.shot(`scroll-${scheme}-2-filters`));
    await p.eval(`document.querySelector('aside button[aria-label="Close filters"]').click()`);
    await p.eval(`[...document.querySelectorAll('main [role=button]')][2].click()`);
    await p.wait(800);
    await until(p, `!document.querySelector('[role=dialog] [role=status]')`, 120);
    await p.eval(`[...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText.includes("I'm interested"))?.click()`);
    await p.wait(300);
    await p.eval(`[...document.querySelectorAll('[role=dialog] [role=tab]')].find(t => t.innerText.startsWith('Job')).click()`);
    await p.wait(300);
    // The drawer's vertically scrolling body (the tab strip is also a scroll area, horizontally).
    const body = `[...document.querySelectorAll('[role=dialog] .scroll-area')].sort((a, b) => (b.scrollHeight - b.clientHeight) - (a.scrollHeight - a.clientHeight))[0]`;
    await p.wheel(1150, 600, 500);
    await p.wait(400);
    log("drawer: chrome / wheel scroll", `${await p.eval(chrome)} / scrollTop ${await p.eval(`${body}.scrollTop`)}`);
    console.log(await p.shot(`scroll-${scheme}-3-drawer`));
    await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]').click()`);

    await p.go(B + "/applications", 2500);
    console.log(await p.shot(`scroll-${scheme}-4-applications`));
    if (await p.eval(`!!document.querySelector('main a[href^="/applications/"]')`)) {
      await p.eval(`document.querySelector('main a[href^="/applications/"]').click()`);
      await until(p, `location.pathname.startsWith('/applications/') && /Strongest experience|Things to prepare/.test(document.querySelector('main').innerText)`, 120);
      await p.wheel(900, 600, 700);
      await p.wait(400);
      log("workspace: chrome / main wheel scroll", `${await p.eval(chrome)} / ${await p.eval(`document.querySelector('main').scrollTop`)}`);
      console.log(await p.shot(`scroll-${scheme}-5-workspace`));
    }
    await p.go(B + "/evidence", 3000);
    await p.eval(`document.querySelector('main button[aria-pressed]').click()`);
    await p.wait(500);
    await p.wheel(1150, 600, 800);
    await p.wait(400);
    log("experience drawer: chrome / wheel scroll", `${await p.eval(chrome)} / ${await p.eval(`[...document.querySelectorAll('[role=dialog] .scroll-area')].sort((a, b) => (b.scrollHeight - b.clientHeight) - (a.scrollHeight - a.clientHeight))[0]?.scrollTop ?? 'no overflow'`)}`);
    console.log(await p.shot(`scroll-${scheme}-6-experience-drawer`));
    if (await p.eval(`[...document.querySelectorAll('[role=dialog] button')].some(b => b.innerText.includes('Edit project'))`)) {
      await p.eval(click("[role=dialog] button", "Edit project"));
      await p.wait(500);
      const red = await p.eval(`getComputedStyle([...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText.startsWith('Remove project'))).color`);
      await p.eval(click("[role=dialog] button", "Remove project"));
      await p.wait(200);
      const red2 = await p.eval(`getComputedStyle([...document.querySelectorAll('[role=dialog] button')].find(b => b.innerText.startsWith('Remove Ledger+'))).color`);
      log("Remove project… / Remove Ledger+ colour", `${red} / ${red2}  (danger token: ${await p.eval(`getComputedStyle(document.documentElement).getPropertyValue('--color-danger').trim()`)})`);
      console.log(await p.shot(`scroll-${scheme}-7-authoring-edit`));
      await p.eval(click("[role=dialog] button", "Cancel"));
      await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]').click()`);
      await p.wait(300);
      await p.eval(click("main button", "Add project"));
      await p.wait(400);
      console.log(await p.shot(`scroll-${scheme}-8-authoring-manual`));
    }
    await p.go(B + "/settings", 1500);
    await p.eval(click("main button", "Reset demo activity"));
    await p.wait(200);
    log("Settings reset button colour", await p.eval(`getComputedStyle([...document.querySelectorAll('main button')].find(b => b.innerText.startsWith('Reset activity'))).color`));
    await p.eval(click("main button", "Cancel"));
  }
  await p.eval("localStorage.removeItem('aora:theme')");
});
