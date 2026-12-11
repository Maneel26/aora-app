import { readFileSync } from "node:fs";
import { withBrowser } from "./cdp.mjs";
// Experience sources — the LOCAL authoring flow (dev server, :3000). Writes lib/experience/owner-profile.json + owner-analyses.json
// when it approves, so back the file up first and restore it afterwards unless the changes are wanted.
// Usage: node capture-experience-authoring.mjs <path-to-test-cv.pdf>
const B = process.env.BASE ?? "http://localhost:3000";
const pdf = readFileSync(process.argv[2]).toString("base64");
const click = (sel, text) =>
  `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (!el) return 'MISSING ' + ${JSON.stringify(text)}; el.click(); return 'ok'; })()`;
const until = async (p, expr, tries = 60) => {
  for (let i = 0; i < tries; i++) {
    if (await p.eval(expr)) return true;
    await p.wait(1500);
  }
  return false;
};
const setValue = (sel, value) =>
  `(() => { const el = document.querySelector(${JSON.stringify(sel)}); const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto,'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input',{bubbles:true})); return 'ok'; })()`;

await withBrowser(async (p) => {
  const log = (k, v) => console.log(k.padEnd(40), typeof v === "string" ? v : JSON.stringify(v));
  await p.viewport(1440, 900);
  await p.go(B + "/evidence", 4000);
  console.log(await p.shot("exp-1-my-experience-authoring"));

  log("Add experience", await p.eval(click("main button", "Add experience")));
  await p.wait(300);
  console.log(await p.shot("exp-2-add-selector"));

  // Upload CV (a fictional test CV — never Emmanuel's real file).
  log("Upload CV", await p.eval(click("[role=menuitem]", "Upload CV")));
  await p.wait(400);
  log("attach PDF", await p.eval(`(() => { const bytes = Uint8Array.from(atob(${JSON.stringify(pdf)}), c => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([bytes], 'test-cv.pdf', { type: 'application/pdf' })); const input = document.querySelector('[role=dialog] input[type=file]'); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); return 'ok'; })()`));
  await p.wait(300);
  console.log(await p.shot("exp-3-upload-cv"));
  log("Read CV", await p.eval(click("[role=dialog] button", "Read CV")));
  log("review shown", await until(p, `document.querySelector('[role=dialog]')?.innerText.includes('Review before adding')`));
  log("review proposals", await p.eval(`[...document.querySelectorAll('[role=dialog] section')].map(s => s.querySelector('p').innerText + ' → ' + s.querySelector('select').selectedOptions[0].text)`));
  console.log(await p.shot("exp-4-cv-review"));
  await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]').click()`);
  await p.wait(400);

  // Portfolio — import Emmanuel's public Ledger+ case study, review, approve.
  await p.eval(click("main button", "Add experience"));
  await p.wait(200);
  await p.eval(click("[role=menuitem]", "Portfolio"));
  await p.wait(300);
  await p.eval(setValue("#portfolio-url", "https://www.edokpa.com/ledger-case-study"));
  await p.wait(200);
  console.log(await p.shot("exp-5-portfolio-url"));
  log("Import page", await p.eval(click("[role=dialog] button", "Import page")));
  log("portfolio review shown", await until(p, `document.querySelector('[role=dialog]')?.innerText.includes('Review before adding')`));
  log("target", await p.eval(`document.querySelector('[role=dialog] select').selectedOptions[0].text`));
  log("Approve", await p.eval(click("[role=dialog] button", "Approve")));
  log("saved + analysed", await until(p, `!document.querySelector('[role=dialog]')`));
  log("portfolio source row", await p.eval(`document.querySelector('main').innerText.match(/Portfolio\\s+edokpa\\.com[^\\n]*\\n[^\\n]*/)?.[0].replace(/\\s+/g,' ')`));

  // Manual — a clearly-labelled test project.
  await p.eval(click("main button", "Add experience"));
  await p.wait(200);
  await p.eval(click("[role=menuitem]", "Add manually"));
  await p.wait(300);
  await p.eval(setValue('[role=dialog] input[aria-label="Project name"]', "Clink"));
  await p.eval(setValue('[role=dialog] input[aria-label="Short description"]', "Sobriety support app (manual test entry)."));
  await p.eval(setValue('[role=dialog] textarea[aria-label="What I did 1"]', "Designed the daily check-in flow."));
  await p.wait(200);
  console.log(await p.shot("exp-6-manual"));
  log("Save manual", await p.eval(click("[role=dialog] button", "Save to experience")));
  log("manual saved", await until(p, `!document.querySelector('[role=dialog]')`));

  await p.eval("window.scrollTo(0,0)");
  console.log(await p.shot("exp-7-library-updated", { fullHeight: 1440 }));
  log("library rows", await p.eval(`[...document.querySelectorAll('main section:last-of-type button')].map(b => b.innerText.split('\\n').join(' | '))`));
  await p.eval(`[...document.querySelectorAll('main button')].find(b => b.innerText.startsWith('Ledger+')).click()`);
  await p.wait(600);
  log("drawer source labels", await p.eval(`[...new Set([...document.querySelectorAll('[role=dialog] li p:last-child')].map(p => p.innerText))]`));
  console.log(await p.shot("exp-8-drawer-provenance"));
});
