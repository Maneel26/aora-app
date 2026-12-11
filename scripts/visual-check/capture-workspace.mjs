import { withBrowser } from "./cdp.mjs";
const W = Number(process.argv[2] || 1440), H = Number(process.argv[3] || 900), state = process.argv[4] || "interested";
const ID = "ashby:granola:0897636e-e415-493e-b501-7c610ea72eff";
await withBrowser(async (p) => {
  await p.viewport(W, H, W < 768);
  await p.go("http://localhost:3000/applications", 2500);
  const ok = await p.eval(`(async () => {
    const r = await fetch("/api/opportunities/search", {method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify({preferences:{roles:["Product Designer","Senior Product Designer"],locations:["United Kingdom"]}})});
    const d = await r.json();
    const o = d.opportunities.find(x => x.id === ${JSON.stringify(ID)});
    if (!o) return "not found";
    const now = new Date().toISOString();
    const rec = { opportunity: { id:o.id, title:o.title, company:o.company, location:o.location, source:o.source, salaryMin:o.salaryMin, salaryMax:o.salaryMax, currency:o.currency, salaryIsEstimate:o.salaryIsEstimate, originalUrl:o.originalUrl, applicationUrl:o.applicationUrl, createdAt:o.createdAt, description:o.description, descriptionType:o.descriptionType },
      saved:false, status: ${JSON.stringify(state)} === "applied" ? "applied" : "interested", interestedAt: now, applicationOpenedAt: ${JSON.stringify(state)} !== "interested" ? now : null, appliedAt: ${JSON.stringify(state)} === "applied" ? now : null, intelligence:null, preparation:{cvNotes:null, answers:[], interviewNotes:null} };
    localStorage.setItem("aora:opportunity-records:v1", JSON.stringify({[o.id]: rec}));
    return "ok";
  })()`);
  console.log("seed:", ok);
  await p.go("http://localhost:3000/applications/" + encodeURIComponent(ID), 25000);
  console.log(await p.eval("document.querySelectorAll('h2').length + ' h2s; ' + [...document.querySelectorAll('h2')].map(h=>h.innerText).join(' | ')"));
  console.log(await p.shot(`workspace-top-${W}-${state}`));
  await p.eval("document.querySelector('main').scrollTop = 900; window.scrollTo(0, 900)");
  await p.wait(500);
  console.log(await p.shot(`workspace-mid-${W}-${state}`));
  await p.eval("document.querySelector('main').scrollTop = 2400; window.scrollTo(0, 2400)");
  await p.wait(500);
  console.log(await p.shot(`workspace-low-${W}-${state}`));
});
