import { withBrowser } from "./cdp.mjs";
// Experience sources — the PUBLIC (production, :3100) read-only views: My experience, drawer, Settings.
const B = process.env.BASE ?? "http://localhost:3100";
await withBrowser(async (p) => {
  const log = (k, v) => console.log(k.padEnd(40), typeof v === "string" ? v : JSON.stringify(v));
  await p.viewport(1440, 900);
  await p.go(B + "/evidence", 2500);
  log("no authoring controls in production", await p.eval(`![...document.querySelectorAll('main button, main a')].some(e => /Add experience|Upload CV|Replace CV|^Edit$|^Add$/.test(e.innerText.trim()))`));
  console.log(await p.shot("exp-public-1-my-experience"));
  await p.eval(`[...document.querySelectorAll('main button')].find(b => b.innerText.startsWith('Ledger+')).click()`);
  await p.wait(600);
  console.log(await p.shot("exp-public-2-drawer"));
  await p.go(B + "/settings", 2000);
  log("settings experience rows", await p.eval(`document.querySelector('main section').innerText.replace(/\\s+/g,' ').slice(0,400)`));
  console.log(await p.shot("exp-public-3-settings"));
  for (const path of ["/api/dev/experience/extract-cv", "/api/dev/experience/import-portfolio", "/api/dev/experience/apply"]) {
    log(`POST ${path}`, await p.eval(`fetch(${JSON.stringify(B + path)}, { method: 'POST', body: '{}' }).then(r => r.status)`));
  }
});
