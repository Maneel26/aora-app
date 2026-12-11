import { withBrowser } from "./cdp.mjs";
// Stage 32 checks: an old (pre-Stage-32) Search Brief still loads and is simplified; edits persist
// across reload; a historical Adzuna Applied record still renders in Applications and its workspace;
// Search Brief captures at 1440 and 1180; the feed contains only ATS/UK roles.
const OLD_BRIEF = {
  roles: ["Product Designer", "Senior Product Designer"],
  locations: ["United Kingdom", "Germany", "Remote Europe"],
  workArrangements: ["Remote", "Hybrid"],
  salary: { minimum: 55000, currency: "GBP", notImportant: false, strict: true },
  sponsorship: { situation: "Graduate visa", showUnspecified: true, prioritizeMentioned: true, hideExplicitlyUnavailable: true },
  interestedThemes: ["Fintech", "AI products"],
  reduceThemes: ["UX research-only roles"],
};
const ADZUNA_ID = "adzuna:5123456789";
const RECORDS = {
  [ADZUNA_ID]: {
    opportunity: {
      id: ADZUNA_ID, title: "Senior Product Designer", company: "Lyst", location: "London, UK", source: "adzuna",
      salaryMin: 56000, salaryMax: 56000, currency: "GBP", salaryIsEstimate: true,
      originalUrl: "https://www.adzuna.co.uk/jobs/details/5123456789", applicationUrl: null, createdAt: "2026-09-20T09:00:00Z",
      description: "We are looking for a Senior Product Designer to join our team in London…", descriptionType: "snippet",
    },
    saved: true, status: "applied", interestedAt: "2026-09-21T10:00:00Z", applicationOpenedAt: null, appliedAt: "2026-09-22T10:00:00Z",
    intelligence: { status: "unavailable", reason: "uncertain", analysisCoverage: "partial", sponsorship: { status: "not_stated", evidence: null } },
    preparation: { cvNotes: null, answers: [], interviewNotes: null },
  },
};

await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go("http://localhost:3000/settings", 4000);
  await p.eval(`localStorage.setItem("aora:search-preferences:v1", ${JSON.stringify(JSON.stringify(OLD_BRIEF))}); localStorage.setItem("aora:opportunity-records:v1", ${JSON.stringify(JSON.stringify(RECORDS))}); "ok"`);

  await p.go("http://localhost:3000/profile", 5000);
  const text = await p.eval("document.querySelector('main').innerText");
  const has = (s) => text.includes(s);
  console.log("old brief loads; summary:", await p.eval(`[...document.querySelectorAll('main p')].find(e=>e.previousElementSibling?.innerText==='How Aora reads this')?.innerText`));
  console.log("removed fields absent:", !has("Germany") && !has("Remote Europe") && !has("Strict") && !has("less of") && !has("Work authorisation") && !has("EUR"));
  console.log("sponsorship switch migrated ON:", await p.eval(`document.querySelector('input[role=switch]').checked`));
  console.log(await p.shot("s32-brief-1440"));

  // Edit: add a role, turn On-site on, change salary, switch sponsorship off — then reload.
  await p.eval(`(() => { const i=document.querySelector('input[aria-label="Add a role"]'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(i,'Lead Product Designer'); i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true})); })()`);
  await p.wait(200);
  await p.eval(`[...document.querySelectorAll('button[aria-pressed]')].find(b=>b.innerText.trim()==='On-site').click()`);
  await p.eval(`(() => { const i=document.querySelector('input[aria-label="Minimum salary in GBP"]'); const set=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set; set.call(i,'70000'); i.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await p.eval(`document.querySelector('input[role=switch]').click()`);
  await p.wait(300);
  await p.go("http://localhost:3000/profile", 4000);
  const stored = JSON.parse(await p.eval(`localStorage.getItem("aora:search-preferences:v1")`));
  console.log("persisted after reload:", JSON.stringify(stored));
  console.log("UI after reload:", await p.eval(`JSON.stringify({ roles: document.querySelector('main').innerText.includes('Lead Product Designer'), onsite: [...document.querySelectorAll('button[aria-pressed]')].find(b=>b.innerText.trim()==='On-site').getAttribute('aria-pressed'), salary: document.querySelector('input[aria-label="Minimum salary in GBP"]').value, sponsorship: document.querySelector('input[role=switch]').checked })`));
  // Restore the default-shaped brief so the feed check below uses the standard roles.
  await p.eval(`localStorage.setItem("aora:search-preferences:v1", ${JSON.stringify(JSON.stringify(OLD_BRIEF))}); "ok"`);

  await p.viewport(1180, 800);
  await p.go("http://localhost:3000/profile", 4000);
  console.log(await p.shot("s32-brief-1180"));
  console.log("overflowX 1180:", await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"));

  await p.viewport(1440, 900);
  await p.go("http://localhost:3000/applications", 4000);
  await p.eval(`[...document.querySelectorAll('main button')].find(b=>b.innerText.trim().startsWith('Applied'))?.click()`);
  await p.wait(400);
  console.log("Applications (Applied tab) shows Adzuna record:", await p.eval(`document.querySelector('main').innerText.includes('Lyst')`));
  console.log(await p.shot("s32-applications-adzuna"));
  await p.go(`http://localhost:3000/applications/${encodeURIComponent(ADZUNA_ID)}`, 5000);
  console.log("Workspace renders Adzuna record:", await p.eval(`JSON.stringify({ title: document.querySelector('main').innerText.includes('Senior Product Designer'), company: document.querySelector('main').innerText.includes('Lyst'), applied: /Applied/.test(document.querySelector('main').innerText) })`));

  await p.go("http://localhost:3000/", 9000);
  const feed = await p.eval(`JSON.stringify({ rows: document.querySelectorAll('main [role=button]').length, adzunaText: document.querySelector('main').innerText.includes('Adzuna'), germany: /Germany|Deutschland|Berlin/.test(document.querySelector('main').innerText), remoteEuropeNotice: document.querySelector('main').innerText.includes('Remote Europe') })`);
  console.log("feed:", feed);
  console.log(await p.shot("s32-feed"));
});
