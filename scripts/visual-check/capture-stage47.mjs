import { withBrowser } from "./cdp.mjs";
// Stage 47 — Opportunities discovery redesign: same-size before/after captures of the Opportunities
// page at 1440×900, 1180×900, 1024×900 and 375×812 (mobile), light + dark, plus a full-height capture.
// Usage: node scripts/visual-check/capture-stage47.mjs before|after   (dev server on BASE)
const B = process.env.BASE ?? "http://localhost:3000";
const P = process.argv[2] ?? "after";
const until = async (p, expr, tries = 120) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(500); } return false; };
// "Ready" = the feed has rendered opportunities (old table rows, or any Stage 47 representation).
const READY = `document.querySelectorAll('main [role=button][aria-pressed], main [data-opportunity]').length > 5`;

await withBrowser(async (p) => {
  for (const scheme of ["light", "dark"]) {
    for (const [w, h, mobile] of [[1440, 900, false], [1180, 900, false], [1024, 900, false], [375, 812, true]]) {
      await p.viewport(w, h, mobile);
      await p.go(B + "/", 600);
      await p.eval(`localStorage.setItem('aora:theme', '${scheme}')`);
      await p.go(B + "/", 800);
      await until(p, READY);
      await p.wait(900);
      const overflow = await p.eval(`document.documentElement.scrollWidth - document.documentElement.clientWidth`);
      console.log(`${scheme} ${w}×${h} overflowX=${overflow}`, await p.shot(`stage-47/${P}-${w}-${scheme}`));
    }
    // One tall capture of the whole page at 1440 for structure review.
    await p.viewport(1440, 900);
    await p.go(B + "/", 800);
    await until(p, READY);
    await p.wait(900);
    const full = await p.eval(`(() => { const s = document.querySelector('main section') ?? document.querySelector('main'); return s.scrollHeight; })()`);
    await p.viewport(1440, Math.min(full + 120, 5000));
    await p.wait(600);
    console.log(`${scheme} full`, await p.shot(`stage-47/${P}-full-${scheme}`));
  }
  await p.eval("localStorage.removeItem('aora:theme')");
});
