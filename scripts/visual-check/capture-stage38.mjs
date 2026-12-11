import { withBrowser } from "./cdp.mjs";
// Stage 38: Interview tab (story rows, verbatim result figures, "Use this for") + the story-scoped
// requirement drawer, on the same Bumble role as the user's reference.
const API = "http://localhost:3000";
const post = async (path, body) => (await fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const feed = (await post("/api/opportunities/search", { preferences: { roles: ["Product Designer", "Senior Product Designer"], workArrangements: [], salary: { minimum: null, notImportant: true }, sponsorship: { prioritiseOffered: true }, interestedThemes: [] } })).opportunities;
const o = feed.find((x) => x.company === "Bumble");
const intel = await post("/api/opportunities/intelligence", { opportunity: o });
const snap = { id: o.id, title: o.title, company: o.company, location: o.location, source: o.source, salaryMin: o.salaryMin, salaryMax: o.salaryMax, currency: o.currency, salaryIsEstimate: o.salaryIsEstimate, originalUrl: o.originalUrl, applicationUrl: o.applicationUrl, createdAt: o.createdAt, description: o.description, descriptionType: o.descriptionType };
const RECORDS = { [o.id]: { opportunity: snap, saved: false, status: "interested", interestedAt: new Date().toISOString(), applicationOpenedAt: null, appliedAt: null, intelligence: intel, preparation: { cvNotes: null, answers: [], interviewNotes: null }, listingStatus: "listed", listingCheckedAt: new Date().toISOString() } };
console.log("bumble intelligence:", intel.status, intel.requirements?.length);
await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go(API + "/settings", 3000);
  await p.eval(`localStorage.setItem("aora:opportunity-records:v1", ${JSON.stringify(JSON.stringify(RECORDS))}); "ok"`);
  await p.go(`${API}/applications/${encodeURIComponent(o.id)}`, 5000);
  await p.eval(`[...document.querySelectorAll('[role=tab]')].find(t=>t.innerText.trim().startsWith('Interview')).click()`);
  await p.wait(500);
  console.log("stories:", await p.eval(`[...document.querySelectorAll('main h3')].map(h=>h.innerText)`));
  console.log("result figures:", await p.eval(`[...document.querySelectorAll('main .bg-success-soft p:first-child')].map(e=>e.innerText.replace(/\\n/g,''))`));
  console.log(await p.shot("s38-1-interview"));
  await p.eval(`[...document.querySelectorAll('main button')].find(b=>/View \\d+ matched requirement/.test(b.innerText)).click()`);
  await p.wait(700);
  console.log("scoped drawer:", await p.eval(`document.querySelector('[role=dialog]')?.innerText.split('\\n').slice(0,4).join(' | ')`), "| items:", await p.eval(`document.querySelectorAll('[role=dialog] [id^="req-"]').length`));
  console.log(await p.shot("s38-2-scoped-drawer"));
  console.log("overflowX:", await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"));
});
