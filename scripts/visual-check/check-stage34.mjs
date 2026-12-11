import { withBrowser } from "./cdp.mjs";
// Stage 34: freshness in the feed, "Older, still open", Monzo 2025 wording, Verified open, Lever
// no-date, Workable present, and revalidation of seeded Saved/Interested/Applied records
// (removed Greenhouse/Ashby roles → "No longer listed"; a failed/unverifiable board keeps its state).
const snap = (id, title, company, source) => ({ id, title, company, location: "London", source, salaryMin: null, salaryMax: null, currency: null, salaryIsEstimate: false, originalUrl: "https://example.com/listing", applicationUrl: null, createdAt: "2026-06-01T00:00:00Z", description: "Seeded record for verification.", descriptionType: "full" });
const rec = (o, extra) => ({ opportunity: o, saved: false, status: "none", interestedAt: null, applicationOpenedAt: null, appliedAt: null, intelligence: { status: "unavailable", reason: "uncertain", analysisCoverage: "full", sponsorship: { status: "not_stated", evidence: null } }, preparation: { cvNotes: null, answers: [{ question: "Why us?", answer: "Kept answer" }], interviewNotes: null }, listingStatus: null, listingCheckedAt: null, ...extra });
const RECORDS = {
  "greenhouse:monzo:1234567": rec(snap("greenhouse:monzo:1234567", "Senior Product Designer (removed)", "Monzo", "greenhouse"), { status: "applied", interestedAt: "2026-09-01T10:00:00Z", appliedAt: "2026-09-03T10:00:00Z" }),
  "ashby:granola:00000000-0000-4000-8000-000000000000": rec(snap("ashby:granola:00000000-0000-4000-8000-000000000000", "Product Designer (removed)", "Granola", "ashby"), { status: "interested", interestedAt: "2026-09-10T10:00:00Z" }),
  "greenhouse:not-a-registry-board:1": rec(snap("greenhouse:not-a-registry-board:1", "Product Designer (board unreachable)", "Unreachable Co", "greenhouse"), { saved: true, listingStatus: "listed", listingCheckedAt: "2026-09-28T10:00:00Z" }),
  "adzuna:5123456789": rec(snap("adzuna:5123456789", "Senior Product Designer", "Lyst", "adzuna"), { status: "applied", interestedAt: "2026-09-21T10:00:00Z", appliedAt: "2026-09-22T10:00:00Z" }),
};
const txt = `document.querySelector('main').innerText`;
await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go("http://localhost:3000/settings", 3000);
  await p.eval(`localStorage.setItem("aora:opportunity-records:v1", ${JSON.stringify(JSON.stringify(RECORDS))}); localStorage.removeItem("aora:search-preferences:v1"); "ok"`);
  await p.go("http://localhost:3000/", 10000);
  const header = await p.eval(`[...document.querySelectorAll('main header div')].map(d=>d.innerText).find(t=>/active opportunit/.test(t))`);
  console.log("header:", header?.split("\n").find((l) => /active/.test(l)));
  console.log("tabs:", await p.eval(`[...document.querySelectorAll('[role=tab]')].map(t=>t.innerText.replace(/\\n/g," ")).join(" | ")`));
  const rows = () => p.eval(`JSON.stringify([...document.querySelectorAll('main [role=button]')].map(r=>r.innerText.replace(/\\n/g," · ")))`);
  const main = JSON.parse(await rows());
  console.log("main rows:", main.length, "| Monzo 2025 in main list:", main.some((r) => /^M · Lead Product Designer · Monzo/.test(r) && !/Growth/.test(r)));
  console.log("first 4:", main.slice(0, 4).map((r) => r.slice(0, 70)));
  console.log("Palantir row:", main.find((r) => /Palantir/.test(r))?.slice(0, 140));
  console.log("Workable rows:", main.filter((r) => /Workable/.test(r)).length, "| Numan:", main.some((r) => /Numan/.test(r)));
  console.log(await p.shot("s34-1-default"));
  await p.eval(`[...document.querySelectorAll('main button')].find(b=>/Older, still open/.test(b.innerText)).click()`);
  await p.wait(400);
  const all = JSON.parse(await rows());
  const monzo = all.find((r) => /Lead Product Designer · Monzo/.test(r) && !/Growth/.test(r));
  console.log("older toggle:", await p.eval(`[...document.querySelectorAll('main button')].find(b=>/Older, still open/.test(b.innerText)).innerText`), "| rows after expand:", all.length);
  console.log("Monzo 2025 row:", monzo);
  await p.eval(`[...document.querySelectorAll('main [role=button]')].find(r=>/Lead Product Designer\\nMonzo/.test(r.innerText) && !/Growth/.test(r.innerText)).scrollIntoView({block:'center'})`);
  await p.wait(300);
  console.log(await p.shot("s34-2-older"));
  await p.eval(`[...document.querySelectorAll('main [role=button]')].find(r=>/Lead Product Designer\\nMonzo/.test(r.innerText) && !/Growth/.test(r.innerText)).click()`);
  await p.wait(1500);
  console.log("drawer meta:", await p.eval(`document.querySelector('[role=dialog]').innerText.split('\\n').slice(0,8).join(' | ')`));
  console.log(await p.shot("s34-3-drawer-monzo"));
  await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]').click()`);
  await p.wait(400);
  for (const tab of ["Applied", "Interested", "Saved"]) {
    await p.eval(`[...document.querySelectorAll('[role=tab]')].find(t=>t.innerText.startsWith(${JSON.stringify(tab)})).click()`);
    await p.wait(500);
    console.log(`${tab} tab unlisted section:`, await p.eval(`(${txt}.match(/No longer listed \\(\\d+\\)[\\s\\S]{0,160}/)||["none"])[0].replace(/\\n/g," · ")`));
  }
  console.log(await p.shot("s34-4-applied-tab"));
  const stored = JSON.parse(await p.eval(`localStorage.getItem("aora:opportunity-records:v1")`));
  console.log("stored records after reconciliation:", Object.entries(stored).map(([id, r]) => `${id} → status=${r.status} saved=${r.saved} listing=${r.listingStatus} answers=${r.preparation.answers.length}`).join("\n   "));
  await p.go("http://localhost:3000/applications", 5000);
  await p.eval(`[...document.querySelectorAll('main button')].find(b=>b.innerText.trim().startsWith('Applied'))?.click()`);
  await p.wait(500);
  console.log("Applications (Applied):", await p.eval(`${txt}.replace(/\\n/g," · ").slice(0,500)`));
  console.log(await p.shot("s34-5-applications"));
  await p.go(`http://localhost:3000/applications/${encodeURIComponent("greenhouse:monzo:1234567")}`, 5000);
  console.log("Workspace note:", await p.eval(`(${txt}.match(/No longer listed[^\\n]*/)||["none"])[0]`), "| applied kept:", await p.eval(`/Applied/.test(${txt})`));
  console.log("overflowX:", await p.eval("document.documentElement.scrollWidth - document.documentElement.clientWidth"));
});
