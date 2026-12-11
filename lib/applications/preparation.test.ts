import { test } from "node:test";
import assert from "node:assert/strict";
import { buildExperienceStories, buildRelevantExperience, relevantCapabilities, strongestFirst, summarizeProjectRelevance, thingsToPrepare } from "./preparation";
import { RequirementEvidencePayload } from "@/lib/opportunity-intelligence/types";
import { EvidenceProject } from "@/lib/experience-types";

const REQUIREMENTS: RequirementEvidencePayload[] = [
  {
    id: "req-1",
    summary: "End-to-end product design",
    relationship: "direct",
    evidence: [
      { id: "ev-1", type: "evidence", projectId: "ledger-plus", projectName: "Ledger+", text: "Led product design end to end." },
      { id: "out-1", type: "outcome", projectId: "ledger-plus", projectName: "Ledger+", text: "15,500+ users." },
    ],
  },
  {
    id: "req-2",
    summary: "Design systems",
    relationship: "related",
    evidence: [{ id: "ev-2", type: "evidence", projectId: "montech", projectName: "Montech", text: "Built reusable components." }],
  },
  {
    id: "req-3",
    summary: "B2B sales enablement",
    relationship: "limited",
    evidence: [{ id: "ev-3", type: "evidence", projectId: "ledger-plus", projectName: "Ledger+", text: "Some tangential evidence." }],
  },
  {
    id: "req-4",
    summary: "Enterprise procurement",
    relationship: "none",
    evidence: [],
  },
];

const ALL_PROJECTS: EvidenceProject[] = [
  { id: "ledger-plus", name: "Ledger+", product: "", evidence: [], outcomes: [], themes: [], originSourceType: "user_provided" },
  { id: "montech", name: "Montech", product: "", evidence: [], outcomes: [], themes: [], originSourceType: "user_provided" },
  { id: "quiet", name: "Quiet", product: "", evidence: [], outcomes: [], themes: [], originSourceType: "user_provided" },
];

test("summarizeProjectRelevance groups evidence by project and tracks the strongest tier cited", () => {
  const result = summarizeProjectRelevance(REQUIREMENTS);
  const ledger = result.find((r) => r.projectId === "ledger-plus");
  assert.equal(ledger?.bestRelationship, "direct"); // direct (req-1) beats limited (req-3)
  assert.equal(ledger?.evidence.length, 3); // ev-1, out-1, ev-3 — deduped, no double counting
  assert.equal(ledger?.requirementCount, 2); // req-1 and req-3

  const montech = result.find((r) => r.projectId === "montech");
  assert.equal(montech?.bestRelationship, "related");
});

test("summarizeProjectRelevance sorts strongest relationship first", () => {
  const result = summarizeProjectRelevance(REQUIREMENTS);
  assert.equal(result[0].projectId, "ledger-plus"); // direct beats related
});

test("summarizeProjectRelevance never includes a project only cited under 'none'", () => {
  const result = summarizeProjectRelevance(REQUIREMENTS);
  // req-4 has no evidence at all, so nothing should be attributed to it
  assert.equal(result.length, 2);
});

test("buildRelevantExperience lists every cited project flat, unranked — no lead/also split", () => {
  const result = buildRelevantExperience(REQUIREMENTS, ALL_PROJECTS);
  assert.deepEqual(
    result.relevant.map((p) => p.projectId).sort(),
    ["ledger-plus", "montech"]
  );
});

test("buildRelevantExperience lists only genuinely uncited candidate projects as not cited — a factual list, not an inference", () => {
  const result = buildRelevantExperience(REQUIREMENTS, ALL_PROJECTS);
  assert.deepEqual(result.notCited.map((p) => p.id), ["quiet"]);
});

test("stories are project-first, built only from direct/related matches, with real outcomes only", () => {
  const projects = ALL_PROJECTS.map((p) => (p.id === "ledger-plus" ? { ...p, product: "Consumer fintech savings product." } : p));
  const stories = buildExperienceStories(REQUIREMENTS, projects);
  assert.deepEqual(stories.map((s) => s.projectId), ["ledger-plus", "montech"]);
  const ledger = stories[0];
  assert.equal(ledger.context, "Consumer fintech savings product.");
  assert.deepEqual(ledger.actions.map((a) => a.id), ["ev-1"], "the limited-tier evidence (ev-3) isn't a story basis");
  assert.deepEqual(ledger.outcomes.map((o) => o.id), ["out-1"]);
  assert.deepEqual(ledger.requirements.map((r) => r.id), ["req-1"]);
  assert.deepEqual(stories[1].outcomes, [], "no outcome is invented when none was matched");
});

test("things to prepare for: no evidence first, then limited, listing order within each", () => {
  const extra: RequirementEvidencePayload[] = [...REQUIREMENTS, { id: "req-5", summary: "Accessibility", relationship: "none", evidence: [] }];
  assert.deepEqual(thingsToPrepare(extra).map((r) => r.id), ["req-4", "req-5", "req-3"]);
});

test("relevant capabilities are those whose supporting evidence was matched to this role", () => {
  const analyses = [
    {
      projectId: "ledger-plus",
      capabilities: [
        { label: "End-to-end product design", supportingEvidence: [{ type: "evidence", id: "ev-1" }] },
        { label: "Onboarding optimisation", supportingEvidence: [{ type: "evidence", id: "ev-9" }] },
      ],
    },
  ];
  const cited = REQUIREMENTS.flatMap((r) => r.evidence).filter((e) => e.projectId === "ledger-plus");
  assert.deepEqual(relevantCapabilities("ledger-plus", cited, analyses), ["End-to-end product design"]);
  assert.deepEqual(relevantCapabilities("quiet", cited, analyses), []);
});

test("strongestFirst orders a project's items by the strongest tier they were cited under", () => {
  const items = REQUIREMENTS.flatMap((r) => r.evidence).filter((e) => e.projectId === "ledger-plus" && e.type === "evidence");
  assert.deepEqual(strongestFirst(REQUIREMENTS, [...items].reverse()).map((i) => i.id), ["ev-1", "ev-3"]);
});

test("outcome figures are lifted verbatim and durations are skipped", async () => {
  const { outcomeFigures } = await import("./preparation");
  assert.deepEqual(outcomeFigures("Signup conversion increased 17% in the first two weeks after the change."), ["17%"]);
  assert.deepEqual(outcomeFigures("Public launch generated 131+ reactions and 20+ comments."), ["131+", "20+"]);
  assert.deepEqual(outcomeFigures("Product reached 15,500+ users and ₦1.4B saved in its first 64 days."), ["15,500+", "₦1.4B"]);
  assert.deepEqual(outcomeFigures("The team shipped the redesign."), []);
});
