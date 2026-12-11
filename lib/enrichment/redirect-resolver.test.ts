import { test } from "node:test";
import assert from "node:assert/strict";
import { extractRedirectDestination } from "./redirect-resolver";

// A real Adzuna "land" page fragment fetched live during the Stage 21 investigation (redirect_url
// for a real listing). Confirms the actual markup Adzuna serves: a meta refresh tag AND a
// window.location.replace call, both un-encoded (raw "&", not "&amp;") pointing at the same URL.
const REAL_ADZUNA_LAND_FRAGMENT = `
<script type="text/javascript" src="https://ajax.googleapis.com/ajax/libs/jquery/3.5.1/jquery.min.js"></script>
<meta http-equiv="refresh" content="5; url=https://www.totaljobs.com/job/senior-product-designer/acorn-by-synergie-job107993525?WT.mc_id=A_RE_ADZPPC_MP1_C23_0_TJ_adz_1050-0dfddd68&adjust_t=1b4qhvi6_1bp228lp&utm_source=adzuna">
<script>
    window.location.replace("https://www.totaljobs.com/job/senior-product-designer/acorn-by-synergie-job107993525?WT.mc_id=A_RE_ADZPPC_MP1_C23_0_TJ_adz_1050-0dfddd68&adjust_t=1b4qhvi6_1bp228lp&utm_source=adzuna");
</script>
`;

test("extracts the destination from a real Adzuna land page via the meta refresh tag", () => {
  const dest = extractRedirectDestination(REAL_ADZUNA_LAND_FRAGMENT);
  assert.equal(dest, "https://www.totaljobs.com/job/senior-product-designer/acorn-by-synergie-job107993525?WT.mc_id=A_RE_ADZPPC_MP1_C23_0_TJ_adz_1050-0dfddd68&adjust_t=1b4qhvi6_1bp228lp&utm_source=adzuna");
});

test("falls back to window.location.replace when no meta refresh tag is present", () => {
  const html = `<script>window.location.replace("https://www.nijobs.com/job/107904090");</script>`;
  assert.equal(extractRedirectDestination(html), "https://www.nijobs.com/job/107904090");
});

test("decodes HTML entities in a properly-escaped meta refresh URL", () => {
  const html = `<meta http-equiv="refresh" content="0; url=https://www.totaljobs.com/job/x?a=1&amp;b=2">`;
  assert.equal(extractRedirectDestination(html), "https://www.totaljobs.com/job/x?a=1&b=2");
});

test("returns null when the page has neither mechanism", () => {
  assert.equal(extractRedirectDestination("<html><body>Nothing here</body></html>"), null);
});
