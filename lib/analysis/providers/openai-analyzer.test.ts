import { test } from "node:test";
import assert from "node:assert/strict";
import { toOpportunityAnalysis } from "./openai-analyzer";
import { buildAnalysisPrompt } from "../prompt";
import { AnalysisResult } from "../types";
import { Opportunity } from "@/lib/types";

const OPPORTUNITY: Opportunity = {
  id: "adzuna:1",
  source: "adzuna",
  sourceJobId: "1",
  title: "Senior Product Designer",
  company: "Acme",
  location: "London",
  locationCountryCode: "gb",
  locationLocality: "London",
  description: "Short Adzuna snippet text.",
  descriptionType: "snippet",
  salaryMin: null,
  salaryMax: null,
  currency: null,
  salaryIsEstimate: false,
  workArrangement: null,
  createdAt: null,
  originalUrl: "https://example.com/job/1",
  applicationUrl: null,
  sponsorshipStatus: "not_stated",
};

const BASE_RESULT: AnalysisResult = {
  roleClassification: { value: "digital_product_design", evidence: [{ text: "Senior Product Designer", source: "metadata" }] },
  roleContext: [],
  requirements: [
    { category: "design_system", summary: "Owns the design system.", sourceExcerpts: ["owns the full design system"], importance: "required" },
  ],
  sponsorshipMention: { status: "not_stated", evidence: null },
};

test("buildAnalysisPrompt uses opportunity.description by default (unchanged behaviour)", () => {
  const { sourceText } = buildAnalysisPrompt(OPPORTUNITY);
  assert.equal(sourceText, OPPORTUNITY.description);
});

test("buildAnalysisPrompt uses a supplied override instead, without touching the system prompt", () => {
  const enriched = "A much longer, richer enriched listing text that mentions the design system.";
  const withOverride = buildAnalysisPrompt(OPPORTUNITY, enriched);
  const withoutOverride = buildAnalysisPrompt(OPPORTUNITY);
  assert.equal(withOverride.sourceText, enriched);
  assert.equal(withOverride.system, withoutOverride.system, "system prompt must be identical regardless of source text override");
});

test("toOpportunityAnalysis: without options, behaves exactly as before (Adzuna description, descriptionType-based coverage)", () => {
  const analysis = toOpportunityAnalysis(OPPORTUNITY, BASE_RESULT);
  assert.equal(analysis.analysisCoverage, "partial"); // descriptionType is "snippet"
  // The requirement's excerpt isn't a substring of the short Adzuna description, so it should be flagged invalid.
  assert.deepEqual(analysis.invalidSourceExcerpts, ["owns the full design system"]);
});

test("toOpportunityAnalysis: with an enriched sourceText + coverage override, both take effect", () => {
  const enrichedText = "The role owns the full design system end to end, across every product surface.";
  const analysis = toOpportunityAnalysis(OPPORTUNITY, BASE_RESULT, { sourceText: enrichedText, analysisCoverage: "full" });

  assert.equal(analysis.analysisCoverage, "full");
  // Now the excerpt DOES appear verbatim in the enriched text, so it must not be flagged invalid —
  // proving invalidSourceExcerpts validates against the actual text fed to the model, not the
  // original Adzuna description, once enrichment has supplied a different source.
  assert.deepEqual(analysis.invalidSourceExcerpts, []);
});

test("toOpportunityAnalysis: a failed-enrichment caller passing analysisCoverage 'partial' explicitly still stays partial", () => {
  const analysis = toOpportunityAnalysis(OPPORTUNITY, BASE_RESULT, { sourceText: OPPORTUNITY.description!, analysisCoverage: "partial" });
  assert.equal(analysis.analysisCoverage, "partial");
});
