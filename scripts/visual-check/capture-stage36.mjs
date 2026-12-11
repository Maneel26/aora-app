import { withBrowser } from "./cdp.mjs";
// Stage 36 captures: Applications list, Workspace Overview, CV, Questions (generated draft),
// Interview, Requirement-evidence drawer. Seeds realistic records from live discovery + the real
// intelligence endpoint (usually cached server-side).
const API = "http://localhost:3000";
const post = async (path, body) => (await fetch(API + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const feed = (await post("/api/opportunities/search", { preferences: { roles: ["Product Designer", "Senior Product Designer"], workArrangements: [], salary: { minimum: null, notImportant: true }, sponsorship: { prioritiseOffered: true }, interestedThemes: ["Fintech", "AI products"] } })).opportunities;
const pick = (company, title) => feed.find((o) => o.company === company && (!title || o.title === title));
const snapshot = (o) => ({ id: o.id, title: o.title, company: o.company, location: o.location, source: o.source, salaryMin: o.salaryMin, salaryMax: o.salaryMax, currency: o.currency, salaryIsEstimate: o.salaryIsEstimate, originalUrl: o.originalUrl, applicationUrl: o.applicationUrl, createdAt: o.createdAt, description: o.description, descriptionType: o.descriptionType });
const now = Date.now();
const iso = (days) => new Date(now - days * 86_400_000).toISOString();
const rec = (o, extra) => ({ opportunity: snapshot(o), saved: false, status: "interested", interestedAt: iso(3), applicationOpenedAt: null, appliedAt: null, intelligence: null, preparation: { cvNotes: null, answers: [], interviewNotes: null }, listingStatus: "listed", listingCheckedAt: iso(0), ...extra });

const monzo = pick("Monzo", "Lead Product Designer, Growth");
const monzoIntel = await post("/api/opportunities/intelligence", { opportunity: monzo });
const others = [
  [pick("Affirm"), { interestedAt: iso(1), applicationOpenedAt: iso(0) }],
  [pick("Checkout.com", "Senior Product Designer"), { interestedAt: iso(5) }],
  [pick("Zoopla"), { interestedAt: iso(7) }],
  [pick("Bumble"), { interestedAt: iso(2) }],
  [pick("Granola"), { status: "applied", interestedAt: iso(20), applicationOpenedAt: iso(15), appliedAt: iso(15) }],
  [pick("Synthesia"), { status: "applied", interestedAt: iso(12), applicationOpenedAt: iso(9), appliedAt: iso(9) }],
  [pick("Numan") ?? pick("Fresha"), { interestedAt: iso(9) }],
].filter(([o]) => o);
const RECORDS = { [monzo.id]: rec(monzo, { interestedAt: iso(0), intelligence: monzoIntel, preparation: { cvNotes: null, answers: [{ question: "What interests you about Monzo?", answer: "Monzo's focus on making money work for everyone lines up with the fintech work I've done on Ledger+…" }], interviewNotes: null } }) };
for (const [o, extra] of others) RECORDS[o.id] = rec(o, extra);
RECORDS["greenhouse:monzo:1234567"] = rec({ ...monzo, id: "greenhouse:monzo:1234567", title: "Senior Product Designer, Savings" }, { interestedAt: iso(30), listingStatus: "no_longer_listed" });
console.log("seeded", Object.keys(RECORDS).length, "records; monzo intelligence:", monzoIntel.status, monzoIntel.requirements?.length);

await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go(API + "/settings", 3000);
  await p.eval(`localStorage.setItem("aora:opportunity-records:v1", ${JSON.stringify(JSON.stringify(RECORDS))}); "ok"`);
  await p.go(API + "/applications", 5000);
  console.log(await p.shot("s36-1-applications"));

  await p.go(`${API}/applications/${encodeURIComponent(monzo.id)}`, 5000);
  console.log(await p.shot("s36-2-overview"));
  const tab = (name) => p.eval(`[...document.querySelectorAll('[role=tab]')].find(t=>t.innerText.trim().startsWith(${JSON.stringify(name)})).click()`);
  await tab("CV"); await p.wait(400);
  console.log(await p.shot("s36-3-cv"));
  await tab("Questions"); await p.wait(400);
  await p.eval(`(() => { const t=document.querySelector('#application-question'); const set=Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set; set.call(t,'Tell us about a time you improved a product experience through design.'); t.dispatchEvent(new Event('input',{bubbles:true})); })()`);
  await p.wait(200);
  await p.eval(`[...document.querySelectorAll('button')].find(b=>b.innerText.trim()==='Draft answer').click()`);
  for (let i = 0; i < 40; i++) { if (await p.eval(`!!document.querySelector('textarea[aria-label="Your answer"]')`)) break; await p.wait(1500); }
  await p.wait(300);
  console.log(await p.shot("s36-4-questions"));
  await tab("Interview"); await p.wait(400);
  console.log(await p.shot("s36-5-interview"));
  await tab("Overview"); await p.wait(300);
  await p.eval(`[...document.querySelectorAll('button')].find(b=>/View all .*requirement evidence/.test(b.innerText)).click()`);
  await p.wait(700);
  console.log(await p.shot("s36-6-evidence-drawer"));
  console.log("overflowX:", await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"));
});
