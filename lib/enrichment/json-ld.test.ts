import { test } from "node:test";
import assert from "node:assert/strict";
import { findJobPostingDescription } from "./json-ld";

const REAL_DESCRIPTION_SNIPPET =
  "Acorn by Synergie is recruiting for an experienced <strong>Senior Product Designer / Retail Designer</strong> to join a growing design team.";

function page(scriptContent: string): string {
  return `<html><head><script type="application/ld+json">${scriptContent}</script></head><body></body></html>`;
}

test("extracts description from a single JobPosting object", () => {
  const html = page(JSON.stringify({ "@context": "https://schema.org", "@type": "JobPosting", title: "Senior Product Designer", description: REAL_DESCRIPTION_SNIPPET }));
  const result = findJobPostingDescription(html);
  assert.equal(result?.title, "Senior Product Designer");
  assert.equal(result?.description, REAL_DESCRIPTION_SNIPPET);
});

test("extracts JobPosting from an array of JSON-LD objects", () => {
  const html = page(
    JSON.stringify([
      { "@type": "Organization", name: "Acme" },
      { "@type": "JobPosting", title: "Product Designer", description: REAL_DESCRIPTION_SNIPPET },
    ])
  );
  const result = findJobPostingDescription(html);
  assert.equal(result?.description, REAL_DESCRIPTION_SNIPPET);
});

test("extracts JobPosting nested inside @graph", () => {
  const html = page(
    JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [{ "@type": "WebPage", name: "Job page" }, { "@type": "JobPosting", title: "Product Designer", description: REAL_DESCRIPTION_SNIPPET }],
    })
  );
  const result = findJobPostingDescription(html);
  assert.equal(result?.description, REAL_DESCRIPTION_SNIPPET);
});

test("finds JobPosting when it's in the second of multiple ld+json script blocks", () => {
  const html = [
    "<html><head>",
    `<script type="application/ld+json">${JSON.stringify({ "@type": "BreadcrumbList", itemListElement: [] })}</script>`,
    `<script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", title: "Product Designer", description: REAL_DESCRIPTION_SNIPPET })}</script>`,
    "</head><body></body></html>",
  ].join("\n");
  const result = findJobPostingDescription(html);
  assert.equal(result?.description, REAL_DESCRIPTION_SNIPPET);
});

test("handles @type as an array containing JobPosting", () => {
  const html = page(JSON.stringify({ "@type": ["Thing", "JobPosting"], title: "Product Designer", description: REAL_DESCRIPTION_SNIPPET }));
  const result = findJobPostingDescription(html);
  assert.equal(result?.description, REAL_DESCRIPTION_SNIPPET);
});

test("skips a malformed JSON-LD block without throwing", () => {
  const html = [
    "<html><head>",
    `<script type="application/ld+json">{ this is not valid json </script>`,
    `<script type="application/ld+json">${JSON.stringify({ "@type": "JobPosting", description: REAL_DESCRIPTION_SNIPPET })}</script>`,
    "</head></html>",
  ].join("\n");
  const result = findJobPostingDescription(html);
  assert.equal(result?.description, REAL_DESCRIPTION_SNIPPET);
});

test("returns null when a JobPosting node exists but has no description", () => {
  const html = page(JSON.stringify({ "@type": "JobPosting", title: "Product Designer" }));
  assert.equal(findJobPostingDescription(html), null);
});

test("returns null when no JobPosting node exists at all", () => {
  const html = page(JSON.stringify({ "@type": "Organization", name: "Acme Corp" }));
  assert.equal(findJobPostingDescription(html), null);
});

test("returns null for a page with no ld+json script at all", () => {
  assert.equal(findJobPostingDescription("<html><body>No structured data here</body></html>"), null);
});
