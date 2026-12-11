import { test } from "node:test";
import assert from "node:assert/strict";
import { toDescriptionBlocks } from "./description-blocks";

test("empty input yields no blocks", () => {
  assert.deepEqual(toDescriptionBlocks(null), []);
  assert.deepEqual(toDescriptionBlocks("   \n  "), []);
});

test("literal '- ' bullets become one list; surrounding lines stay paragraphs, verbatim", () => {
  const text = "We're looking for a Product Designer.\nWhy this role is special:\n\n- Invent the future of software.\n- Shape our early team.\n\nWe work in person.";
  assert.deepEqual(toDescriptionBlocks(text), [
    { type: "paragraph", text: "We're looking for a Product Designer." },
    { type: "heading", text: "Why this role is special:" },
    { type: "list", items: ["Invent the future of software.", "Shape our early team."] },
    { type: "paragraph", text: "We work in person." },
  ]);
});

test("a short unpunctuated line directly introducing a list is a heading; otherwise not", () => {
  assert.deepEqual(toDescriptionBlocks("What you'll do\n- Design things\n- Ship things"), [
    { type: "heading", text: "What you'll do" },
    { type: "list", items: ["Design things", "Ship things"] },
  ]);
  // A full sentence before a list is not promoted to a heading.
  assert.equal(toDescriptionBlocks("You will work closely with engineers and PMs.\n- Design")[0].type, "paragraph");
  // A short line NOT followed by a list is not a heading either — never invented.
  assert.equal(toDescriptionBlocks("About Granola\nWe build tools.")[0].type, "paragraph");
});

test("other bullet markers are recognised", () => {
  assert.deepEqual(toDescriptionBlocks("• One\n* Two\n· Three"), [{ type: "list", items: ["One", "Two", "Three"] }]);
});

test("hyphenated words and ranges are not mistaken for bullets", () => {
  assert.deepEqual(toDescriptionBlocks("Full-time role, £90k-£120k."), [{ type: "paragraph", text: "Full-time role, £90k-£120k." }]);
});
