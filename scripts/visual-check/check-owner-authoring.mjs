import { readFileSync } from "node:fs";
import { withBrowser } from "./cdp.mjs";
// Owner authoring (LOCAL dev server only). Writes lib/experience/owner-profile.json + owner-analyses.json —
// back them up first and restore afterwards unless the changes are wanted. Makes real AI calls.
// Usage: node scripts/visual-check/check-owner-authoring.mjs <fictional-test-cv.pdf>
const B = process.env.BASE ?? "http://localhost:3000";
const pdf = readFileSync(process.argv[2]).toString("base64");
const files = () => {
  const p = JSON.parse(readFileSync("lib/experience/owner-profile.json", "utf8"));
  const a = JSON.parse(readFileSync("lib/experience/owner-analyses.json", "utf8"));
  return { p, a };
};
const click = (sel, text) => `(() => { const el = [...document.querySelectorAll(${JSON.stringify(sel)})].find(e => e.innerText.trim().startsWith(${JSON.stringify(text)})); if (!el) return 'MISSING ' + ${JSON.stringify(text)}; el.click(); return 'ok'; })()`;
const until = async (p, expr, tries = 90) => { for (let i = 0; i < tries; i++) { if (await p.eval(expr)) return true; await p.wait(1000); } return false; };
const setValue = (sel, value) => `(() => { const el = document.querySelector(${JSON.stringify(sel)}); const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto,'value').set.call(el, ${JSON.stringify(value)}); el.dispatchEvent(new Event('input',{bubbles:true})); return 'ok'; })()`;
const dialogGone = `!document.querySelector('[role=dialog][aria-label]')`;

await withBrowser(async (p) => {
  const log = (k, v) => console.log(String(k).padEnd(44), typeof v === "string" ? v : JSON.stringify(v));
  await p.viewport(1440, 900);
  await p.go(B + "/evidence", 4000);
  log("authoring cards present (local dev)", await p.eval(`['Upload CV','Add project'].every(t => [...document.querySelectorAll('main button')].some(b => b.innerText.trim() === t))`));

  // CV: upload → review → approve only the Quiet match, with a version.
  log("Upload CV", await p.eval(click("main button", "Upload CV")));
  await p.wait(400);
  await p.eval(`(() => { const bytes = Uint8Array.from(atob(${JSON.stringify(pdf)}), c => c.charCodeAt(0)); const dt = new DataTransfer(); dt.items.add(new File([bytes], 'test-cv.pdf', { type: 'application/pdf' })); const input = document.querySelector('[role=dialog] input[type=file]'); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); })()`);
  await p.eval(setValue("#cv-version", "Test CV v1"));
  await p.eval(click("[role=dialog] button", "Read CV"));
  log("CV review shown", await until(p, `document.querySelector('[role=dialog]')?.innerText.includes('Review before adding')`));
  // Ignore everything except the proposal suggested for Quiet.
  await p.eval(`[...document.querySelectorAll('[role=dialog] section')].forEach(sec => { const sel = sec.querySelector('select'); if (!sel.selectedOptions[0].text.includes('possible match')) { sel.value = 'ignore'; sel.dispatchEvent(new Event('change', { bubbles: true })); } })`);
  await p.wait(300);
  log("Approve", await p.eval(click("[role=dialog] button", "Approve")));
  log("CV applied", await until(p, dialogGone));
  let f = files();
  log("CV source", f.p.sources.cv);
  log("Quiet gained CV statement(s)", f.p.projects.find((x) => x.id === "quiet").evidence.filter((s) => s.sourceType === "cv").map((s) => s.sourceDetail ?? "CV"));

  // Portfolio: page from the site → review → approve into Ledger+.
  await p.eval(setValue('input[aria-label="Portfolio page URL"]', "https://www.edokpa.com/ledger-case-study"));
  await p.eval(click("main button", "Add"));
  await p.wait(400);
  await p.eval(click("[role=dialog] button", "Import page"));
  log("portfolio review shown", await until(p, `document.querySelector('[role=dialog]')?.innerText.includes('Review before adding')`));
  log("target", await p.eval(`document.querySelector('[role=dialog] select').selectedOptions[0].text`));
  await p.eval(click("[role=dialog] button", "Approve"));
  log("portfolio applied", await until(p, dialogGone));
  f = files();
  log("portfolios", f.p.sources.portfolios.map((x) => `${x.url} (${x.pages.map((pg) => pg.title).join(", ")})`));

  // Manual: new project.
  await p.eval(click("main button", "Add project"));
  await p.wait(400);
  await p.eval(setValue('[role=dialog] input[aria-label="Project name"]', "Test Manual Project"));
  await p.eval(setValue('[role=dialog] input[aria-label="Short description"]', "Owner-tooling test entry."));
  await p.eval(setValue('[role=dialog] textarea[aria-label="What I did 1"]', "Designed the onboarding checklist."));
  await p.eval(click("[role=dialog] button", "Save to experience"));
  log("manual saved", await until(p, dialogGone));

  // Edit it (drawer → Edit project), then remove it.
  await p.go(B + "/evidence", 3000);
  await p.eval(`[...document.querySelectorAll('main button[aria-pressed]')].find(b => b.innerText.includes('Test Manual Project')).click()`);
  await p.wait(500);
  log("Edit project", await p.eval(click("[role=dialog] button", "Edit project")));
  await p.wait(500);
  await p.eval(setValue('[role=dialog] textarea[aria-label="Evidence 1"]', "Designed and tested the onboarding checklist."));
  await p.eval(click("[role=dialog] button", "Save changes"));
  log("edit saved", await until(p, dialogGone));
  f = files();
  log("edited text", f.p.projects.find((x) => x.name === "Test Manual Project")?.evidence[0].text);
  await p.go(B + "/evidence", 3000);
  await p.eval(`[...document.querySelectorAll('main button[aria-pressed]')].find(b => b.innerText.includes('Test Manual Project')).click()`);
  await p.wait(500);
  await p.eval(click("[role=dialog] button", "Edit project"));
  await p.wait(400);
  await p.eval(click("[role=dialog] button", "Remove project"));
  await p.wait(200);
  await p.eval(click("[role=dialog] button", "Remove Test Manual Project"));
  log("removed", await until(p, dialogGone));
  f = files();
  log("projects now", f.p.projects.map((x) => x.name));
  log("analyses match projects", JSON.stringify(f.a.analyses.map((x) => x.projectId)) === JSON.stringify(f.p.projects.map((x) => x.id)));

  await p.go(B + "/evidence", 3000);
  console.log(await p.shot("owner-sources-configured"));
});
