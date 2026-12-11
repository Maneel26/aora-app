import { test } from "node:test";
import assert from "node:assert/strict";
import { htmlDescriptionToText } from "./html-to-text";

// A real (trimmed) JobPosting.description fetched live from totaljobs.com during the Stage 21
// investigation — kept as a fixture so this test exercises the actual markup shapes real
// publishers use (attribute-bearing tags, <strong>, <ul>/<li>, <br>, an HTML entity) rather than
// only hand-picked synthetic cases.
const REAL_TOTALJOBS_FRAGMENT =
  'Senior Product Designer<br><br><p data-end="261"><strong data-start="111">Swindon, Wiltshire | £38,000-£40,000 per annum</strong></p><br><br>What We Offer<br><br><ul><li><strong data-start="1086">£38,000-£40,000 per annum</strong>, depending on experience.</li><li>Annual bonus.</li></ul><p>Comply with Health &amp; Safety requirements.</p>';

test("strips tags and attributes while keeping the text content", () => {
  const text = htmlDescriptionToText(REAL_TOTALJOBS_FRAGMENT);
  assert.ok(!text.includes("<"), "no tag characters should remain");
  assert.ok(text.includes("Swindon, Wiltshire"));
  assert.ok(text.includes("£38,000-£40,000 per annum"));
});

test("decodes HTML entities", () => {
  const text = htmlDescriptionToText(REAL_TOTALJOBS_FRAGMENT);
  assert.ok(text.includes("Health & Safety"));
  assert.ok(!text.includes("&amp;"));
});

test("turns list items into readable bullet lines", () => {
  const text = htmlDescriptionToText("<ul><li>Design systems</li><li>Prototyping</li></ul>");
  assert.equal(text, "- Design systems\n- Prototyping");
});

test("turns paragraphs and line breaks into line breaks, not run-together text", () => {
  const text = htmlDescriptionToText("<p>First paragraph.</p><p>Second paragraph.</p>");
  const lines = text.split("\n").filter((l) => l.length > 0);
  assert.deepEqual(lines, ["First paragraph.", "Second paragraph."]);
});

test("collapses repeated whitespace and blank lines", () => {
  const text = htmlDescriptionToText("<p>Line one</p><br><br><br><p>Line   two   with   gaps</p>");
  assert.ok(!/\n{3,}/.test(text));
  assert.ok(text.includes("Line two with gaps"));
});

test("removes script/style content defensively, never leaking it into output", () => {
  const text = htmlDescriptionToText('<p>Real content</p><script>alert("x")</script><style>.a{color:red}</style>');
  assert.equal(text, "Real content");
});

test("does not summarize or drop content — output length is not drastically smaller than input's text content", () => {
  const html = "<p>" + "word ".repeat(50) + "</p>";
  const text = htmlDescriptionToText(html);
  assert.ok(text.split(/\s+/).length >= 50);
});
