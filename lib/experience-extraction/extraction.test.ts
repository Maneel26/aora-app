import { test } from "node:test";
import assert from "node:assert/strict";
import { initialProjects } from "@/lib/experience-data";
import { normaliseForMatch, statementIssues, toProposals } from "./validate";
import { checkPortfolioUrl, fetchPortfolioPage, portfolioHtmlToText } from "./portfolio";
import { checkPdfBytes } from "./pdf";
import { ExtractionInputError } from "./limits";

const CV = `Emmanuel Edokpa — Product Designer
Northbank · Product Designer
• Redesigned onboarding after identifying significant drop-off.
• Signup conversion increased 17% in the first two weeks.`;

test("excerpts must appear in the source (tolerant of bullets, quotes, dashes, spacing)", () => {
  const source = normaliseForMatch(CV);
  assert.deepEqual(statementIssues("Redesigned onboarding.", "Redesigned   onboarding after identifying significant drop-off.", source), []);
  assert.deepEqual(statementIssues("Led a rebrand.", "Led the company rebrand", source), ["excerpt_not_found"]);
});

test("a figure not present in the excerpt is flagged (no invented metrics)", () => {
  const source = normaliseForMatch(CV);
  assert.deepEqual(statementIssues("Signup conversion increased 17%.", "Signup conversion increased 17% in the first two weeks.", source), []);
  assert.deepEqual(statementIssues("Signup conversion increased 27%.", "Signup conversion increased 17% in the first two weeks.", source), ["figure_not_in_excerpt"]);
});

test("proposals carry checks and an existing-project suggestion, but nothing is trusted", () => {
  const proposals = toProposals(
    {
      candidate: { name: "Emmanuel Edokpa", headline: "Product Designer" },
      projects: [
        { name: "Ledger+", organisation: "Northbank", role: "Product Designer", context: "Savings app.", evidence: [{ text: "Redesigned onboarding.", sourceExcerpt: "Redesigned onboarding after identifying significant drop-off." }], outcomes: [{ text: "Conversion up 40%.", sourceExcerpt: "Signup conversion increased 17% in the first two weeks." }] },
        { name: "Empty", organisation: null, role: null, context: "", evidence: [], outcomes: [] },
      ],
    },
    CV,
    initialProjects
  );
  assert.equal(proposals.length, 1);
  assert.equal(proposals[0].suggestedProjectId, "ledger-plus");
  assert.deepEqual(proposals[0].statements.map((s) => s.issues), [[], ["figure_not_in_excerpt"]]);
});

test("portfolio URLs: only https on edokpa.com — no other hosts, ports, credentials, localhost or private addresses", () => {
  assert.deepEqual(checkPortfolioUrl("https://www.edokpa.com/ledger-case-study#top"), { ok: true, url: "https://www.edokpa.com/ledger-case-study" });
  assert.equal(checkPortfolioUrl("https://edokpa.com").ok, true);
  for (const bad of [
    "http://www.edokpa.com",
    "https://evil.example",
    "https://www.edokpa.com.evil.example",
    "https://edokpa.com:8443/",
    "https://user:pass@www.edokpa.com/",
    "https://localhost/",
    "https://127.0.0.1/",
    "https://169.254.169.254/latest/meta-data",
    "https://10.0.0.1/",
    "file:///etc/passwd",
    "not a url",
  ]) {
    assert.equal(checkPortfolioUrl(bad).ok, false, bad);
  }
});

function fakeFetch(routes: Record<string, { status: number; location?: string; body?: string; type?: string }>) {
  const calls: string[] = [];
  const impl = (async (input: string | URL | Request) => {
    const url = String(input);
    calls.push(url);
    const r = routes[url];
    if (!r) throw new Error(`unexpected fetch ${url}`);
    return new Response(r.body ?? "", { status: r.status, headers: { ...(r.location ? { location: r.location } : {}), "content-type": r.type ?? "text/html" } });
  }) as typeof fetch;
  return { calls, impl };
}

test("redirects are followed only while they stay on the allowlist", async () => {
  const ok = fakeFetch({ "https://edokpa.com/": { status: 308, location: "https://www.edokpa.com/" }, "https://www.edokpa.com/": { status: 200, body: "<p>Hi</p>" } });
  assert.equal((await fetchPortfolioPage("https://edokpa.com/", ok.impl)).html, "<p>Hi</p>");

  const escape = fakeFetch({ "https://www.edokpa.com/x": { status: 302, location: "http://169.254.169.254/latest/meta-data" } });
  await assert.rejects(fetchPortfolioPage("https://www.edokpa.com/x", escape.impl), ExtractionInputError);
  assert.deepEqual(escape.calls, ["https://www.edokpa.com/x"]);

  const blocked = fakeFetch({});
  await assert.rejects(fetchPortfolioPage("https://evil.example/", blocked.impl), ExtractionInputError);
  assert.deepEqual(blocked.calls, []);

  const loop = fakeFetch({ "https://www.edokpa.com/a": { status: 302, location: "/b" }, "https://www.edokpa.com/b": { status: 302, location: "/a" } });
  await assert.rejects(fetchPortfolioPage("https://www.edokpa.com/a", loop.impl), ExtractionInputError);

  const notHtml = fakeFetch({ "https://www.edokpa.com/cv.pdf": { status: 200, type: "application/pdf" } });
  await assert.rejects(fetchPortfolioPage("https://www.edokpa.com/cv.pdf", notHtml.impl), ExtractionInputError);
});

test("portfolio HTML becomes plain text: scripts dropped, breakpoint duplicates removed, title kept", () => {
  const { title, text } = portfolioHtmlToText(
    `<html><head><title>Ledger+ case study – Emmanuel Edokpa</title><script>alert(1)</script></head><body><h1>Ledger+</h1><div>Saving money, redesigned</div><div>Saving money, redesigned</div><style>.a{}</style><p>Signup rose 17% &amp; more</p></body></html>`
  );
  assert.equal(title, "Ledger+ case study");
  assert.equal(text, "Ledger+\nSaving money, redesigned\nSignup rose 17% & more");
});

test("PDF checks: real PDF bytes and the 5 MB limit", () => {
  assert.throws(() => checkPdfBytes(new Uint8Array()), ExtractionInputError);
  assert.throws(() => checkPdfBytes(new TextEncoder().encode("<html>not a pdf</html>")), ExtractionInputError);
  assert.throws(() => checkPdfBytes(new Uint8Array(5 * 1024 * 1024 + 1).fill(37)), ExtractionInputError);
  assert.doesNotThrow(() => checkPdfBytes(new TextEncoder().encode("%PDF-1.7 ...")));
});
