import { withBrowser } from "./cdp.mjs";
// Public-readiness pass: fresh visitor (storage cleared) against the production server on :3100.
const B = process.env.BASE ?? "http://localhost:3100";
await withBrowser(async (p) => {
  await p.viewport(1440, 900);
  await p.go(B + "/profile", 1500);
  await p.eval("localStorage.clear()");
  await p.go(B + "/profile", 2000);
  console.log("brief:", await p.eval("document.querySelector('main').innerText.split('\\n').slice(0,6).join(' | ')"));
  console.log(await p.shot("public-4-search-brief"));
  await p.go(B + "/evidence", 1500);
  console.log(await p.shot("public-2-my-experience"));
  await p.eval("document.querySelector('main .grid > button').click()");
  await p.wait(600);
  console.log(await p.shot("public-3-my-experience-drawer"));
  await p.go(B + "/settings", 1500);
  console.log(await p.shot("public-1-settings"));
  console.log("stored keys after browsing:", await p.eval("Object.keys(localStorage).join(',') || 'none'"));
});
