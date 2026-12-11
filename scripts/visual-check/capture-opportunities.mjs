import { withBrowser } from "./cdp.mjs";
await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go("http://localhost:3000/", 9000);
  for (const name of ["Granola", "Synthesia", "Motorway"]) {
    await p.eval(`[...document.querySelectorAll('main [role=button]')].find(r=>r.innerText.includes(${JSON.stringify(name)}))?.click()`);
    await p.wait(4000);
  }
  await p.eval(`document.querySelector('[role=dialog] button[aria-label=Close]')?.click()`);
  await p.wait(700);
  console.log(await p.shot("craft-1-default"));
  await p.eval(`(() => { const r=[...document.querySelectorAll('main [role=button]')].find(r=>r.innerText.includes('Granola')); r.scrollIntoView({block:'center'}); r.click(); })()`);
  await p.wait(3500);
  console.log(await p.shot("craft-2-overview"));
  await p.eval(`[...document.querySelectorAll('[role=tab]')].find(b=>b.innerText.trim()==='Aora').click()`);
  await p.wait(800);
  console.log(await p.shot("craft-3-aora"));
  console.log(await p.eval("JSON.stringify({font: getComputedStyle(document.body).fontFamily.slice(0,60), overflowX: document.documentElement.scrollWidth - document.documentElement.clientWidth})"));
});
