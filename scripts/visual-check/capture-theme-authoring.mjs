import { readFileSync } from "node:fs";
import { withBrowser } from "./cdp.mjs";
// Stage 44: the LOCAL owner-authoring screens in both themes (dev server). Opens every sheet, runs one
// CV extraction with a fictional test CV for the review screen, and never approves or saves anything.
// Usage: node scripts/visual-check/capture-theme-authoring.mjs <fictional-test-cv.pdf>
const B = process.env.BASE ?? "http://localhost:3000";
const pdf = readFileSync(process.argv[2]).toString("base64");
const click = (sel, text) => `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (!el) return 'MISSING ' + ${JSON.stringify(text)}; el.click(); return 'ok'; })()`;
const until = async (p, expr, tries = 90) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(1000); } return false; };
const close = `document.querySelector('[role=dialog] button[aria-label=Close]')?.click()`;
await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  for (const scheme of ["light", "dark"]) {
    await p.go(B + "/evidence", 1500);
    await p.eval(`localStorage.setItem('aora:theme', '${scheme}')`);
    await p.go(B + "/evidence", 4000);
    console.log(await p.shot(`theme-${scheme}-a1-authoring-page`));
    await p.eval(`[...document.querySelectorAll('main button[aria-label="Source actions"]')][0]?.click()`);
    await p.wait(300);
    console.log(await p.shot(`theme-${scheme}-a2-source-menu`));
    await p.eval(`document.body.click()`);
    await p.eval(click("main button", "Upload CV"));
    await p.wait(400);
    await p.eval(`(() => { const bytes = Uint8Array.from(atob(${JSON.stringify(pdf)}), c => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([bytes], 'test-cv.pdf', { type: 'application/pdf' })); const i = document.querySelector('[role=dialog] input[type=file]'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })); })()`);
    await p.wait(300);
    console.log(await p.shot(`theme-${scheme}-a3-upload-cv`));
    await p.eval(click("[role=dialog] button", "Read CV"));
    console.log("review shown:", await until(p, `document.querySelector('[role=dialog]')?.innerText.includes('Review before adding')`));
    console.log(await p.shot(`theme-${scheme}-a4-cv-review`));
    await p.eval(close);
    await p.wait(400);
    await p.eval(click("main button", "Add project"));
    await p.wait(400);
    console.log(await p.shot(`theme-${scheme}-a5-manual`));
    await p.eval(close);
    await p.wait(400);
    await p.eval(`document.querySelector('main button[aria-pressed]').click()`);
    await p.wait(500);
    await p.eval(click("[role=dialog] button", "Edit project"));
    await p.wait(500);
    console.log(await p.shot(`theme-${scheme}-a6-edit-project`));
    await p.eval(close);
  }
  await p.eval("localStorage.removeItem('aora:theme')");
});
