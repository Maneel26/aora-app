import { test } from "node:test";
import assert from "node:assert/strict";
import { atsHtmlToText, titleMatchesKeywords } from "./shared";

test("a title matches a keyword when it contains all of the keyword's words", () => {
  assert.equal(titleMatchesKeywords("Lead Product Designer, Growth", ["Product Designer"]), true);
  assert.equal(titleMatchesKeywords("Staff/Principal Product Designer", ["Product Designer"]), true);
  assert.equal(titleMatchesKeywords("Product Designer, Enterprise (Staff-level / L6)", ["Senior Product Designer", "Product Designer"]), true);
  assert.equal(titleMatchesKeywords("Product Designer", ["Senior Product Designer"]), false);
  assert.equal(titleMatchesKeywords("Director of Product Design", ["Product Designer"]), false);
  assert.equal(titleMatchesKeywords("Backend Engineer", ["Product Designer"]), false);
  assert.equal(titleMatchesKeywords("Product Designer", []), false);
});

test("entity-escaped HTML (Greenhouse) becomes clean plain text", () => {
  const text = atsHtmlToText("&lt;p&gt;We&amp;#39;re hiring.&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Figma&lt;/li&gt;&lt;/ul&gt;", { entityEscaped: true });
  assert.equal(text, "We're hiring.\n\n- Figma");
  assert.equal(atsHtmlToText(""), null);
});

test("career-stage titles are excluded unless the requested role names that stage", async () => {
  const { titleMatchKind } = await import("../title-match");
  const brief = ["Product Designer", "Senior Product Designer"];
  assert.equal(titleMatchKind("Product Designer, Internship", brief), null);
  assert.equal(titleMatchKind("Product Designer, New Grad", brief), null);
  assert.equal(titleMatchKind("Junior Product Designer", brief), null);
  assert.equal(titleMatchKind("Graduate Product Designer", brief), null);
  assert.equal(titleMatchKind("Product Design Intern", ["Product Design"]), null);
  assert.equal(titleMatchKind("Apprentice Product Designer", brief), null);
  assert.equal(titleMatchKind("Product Designer (Placement Year)", brief), null);
  assert.equal(titleMatchKind("Product Designer", brief), "exact");
  assert.equal(titleMatchKind("Senior Product Designer", brief), "exact");
  assert.equal(titleMatchKind("Internal Tools Product Designer", brief), "exact", "'internal' is not 'intern'");
  // Asked for explicitly → included.
  assert.equal(titleMatchKind("Junior Product Designer", ["Junior Product Designer"]), "exact");
  assert.equal(titleMatchKind("Product Designer, New Grad", ["New Grad Product Designer"]), "exact");
});

test("Lead / Staff / Principal are adjacent; Head / Director / VP only when requested", async () => {
  const { titleMatchKind } = await import("../title-match");
  const brief = ["Product Designer", "Senior Product Designer"];
  assert.equal(titleMatchKind("Lead Product Designer, Growth", brief), "adjacent");
  assert.equal(titleMatchKind("Staff/Principal Product Designer", brief), "adjacent");
  assert.equal(titleMatchKind("Principal Product Designer", brief), "adjacent");
  assert.equal(titleMatchKind("Member of Product Staff, Product Designer", brief), "exact", "'Member of Staff' is a title style, not seniority");
  assert.equal(titleMatchKind("Senior Product Designer", ["Product Designer"]), "adjacent");
  assert.equal(titleMatchKind("Head of Product Designer Community", brief), null);
  assert.equal(titleMatchKind("VP, Product Designer", brief), null);
  assert.equal(titleMatchKind("Vice President, Product Designer", brief), null);
  assert.equal(titleMatchKind("Director, Product Designer", ["Director Product Designer"]), "exact");
});
