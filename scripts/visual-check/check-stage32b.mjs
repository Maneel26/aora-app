import { withBrowser } from "./cdp.mjs";
// Stage 32B: sponsorship ranking vs hiding in the feed (switch ON/OFF), salary display, brief
// persistence, and Search Brief captures at 1440 and 1180.
const KEY = "aora:search-preferences:v1";
const brief = (on) => JSON.stringify({ roles: ["Product Designer", "Senior Product Designer"], workArrangements: ["Remote", "Hybrid"], salary: { minimum: 55000, notImportant: false }, sponsorship: { prioritiseOffered: on }, interestedThemes: ["Fintech", "AI products", "0→1 products"] });
const feedState = `JSON.stringify((() => { const rows=[...document.querySelectorAll('main [role=button]')].map(r=>r.innerText.split('\\n').slice(0,2).join(' @ ')); return { count: rows.length, top3: rows.slice(0,3), n8nVisible: rows.some(r=>/n8n/i.test(r)), monzoRanks: rows.map((r,i)=>/Monzo/.test(r)?i+1:null).filter(Boolean), deliverooRank: rows.findIndex(r=>/Deliveroo/.test(r))+1 }; })())`;

await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go("http://localhost:3000/settings", 3000);
  await p.eval(`localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(brief(true))}); "ok"`);
  await p.go("http://localhost:3000/", 9000);
  console.log("feed, switch ON :", await p.eval(feedState));

  await p.eval(`localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(brief(false))}); "ok"`);
  await p.go("http://localhost:3000/", 9000);
  console.log("feed, switch OFF:", await p.eval(feedState));

  await p.eval(`localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(brief(true))}); "ok"`);
  await p.go("http://localhost:3000/profile", 4000);
  console.log("salary input:", await p.eval(`document.querySelector('input[aria-label="Minimum salary in GBP"]').value`));
  console.log("summary:", await p.eval(`[...document.querySelectorAll('main p')].slice(0,4).map(e=>e.innerText).join(' | ')`));
  console.log("page fits 1440x900:", await p.eval(`JSON.stringify({ scrollHeight: document.querySelector('main').scrollHeight, clientHeight: document.querySelector('main').clientHeight })`));
  console.log(await p.shot("s32b-brief-1440"));

  // Type a new salary the way a person would, then reload.
  await p.eval(`(() => { const i=document.querySelector('input[aria-label="Minimum salary in GBP"]'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(i,'£62,5000'); i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await p.wait(200);
  console.log("after typing, input shows:", await p.eval(`document.querySelector('input[aria-label="Minimum salary in GBP"]').value`));
  await p.eval(`document.querySelector('input[role=switch]').click()`);
  await p.wait(200);
  await p.go("http://localhost:3000/profile", 4000);
  console.log("persisted:", await p.eval(`localStorage.getItem(${JSON.stringify(KEY)})`));
  console.log("after reload, input shows:", await p.eval(`document.querySelector('input[aria-label="Minimum salary in GBP"]').value`), "switch:", await p.eval(`document.querySelector('input[role=switch]').checked`));

  await p.eval(`localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(brief(true))}); "ok"`);
  await p.viewport(1180, 800);
  await p.go("http://localhost:3000/profile", 4000);
  console.log("page fits 1180x800:", await p.eval(`JSON.stringify({ scrollHeight: document.querySelector('main').scrollHeight, clientHeight: document.querySelector('main').clientHeight, overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth })`));
  console.log(await p.shot("s32b-brief-1180"));
});
