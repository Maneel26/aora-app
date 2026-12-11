import { ExperienceAnalysis } from "./types";

/**
 * The frozen, approved ExperienceAnalysis for the 4 seed evidence projects (Stage 5A/6B).
 * Committed as real data rather than read from `.dev-analysis-cache/` at request time — that
 * directory is gitignored and dev-only, so it doesn't exist in any deployed environment. This is
 * the production-safe source production code (the opportunity-intelligence pipeline) reads from.
 * Not a new analysis — copied verbatim from the cached output already produced by the frozen
 * ExperienceAnalyzer; regenerate this file, don't hand-edit it, if those source projects change.
 */
export const seedExperienceAnalyses: ExperienceAnalysis[] = [
  {
    projectId: "ledger-plus",
    capabilities: [
      {
        id: "ledger-plus-capability-0",
        label: "Product design across customer and operational experiences",
        description:
          "The evidence demonstrates experience designing across both mobile customer journeys and administrative dashboards.",
        supportingEvidence: [{ type: "evidence", id: "ledger-plus-evidence-1" }],
      },
      {
        id: "ledger-plus-capability-1",
        label: "Onboarding optimisation",
        description:
          "The evidence suggests an ability to identify onboarding drop-off and redesign the experience in response to that problem.",
        supportingEvidence: [
          { type: "evidence", id: "ledger-plus-evidence-2" },
          { type: "outcome", id: "ledger-plus-outcome-1" },
        ],
      },
      {
        id: "ledger-plus-capability-2",
        label: "KYC and identity-verification experience design",
        description: "The evidence demonstrates work to reduce unnecessary friction in KYC by introducing BVN lookup.",
        supportingEvidence: [{ type: "evidence", id: "ledger-plus-evidence-3" }],
      },
      {
        id: "ledger-plus-capability-3",
        label: "Design informed by measurable product outcomes",
        description:
          "The evidence connects a product change to a measured increase in signup conversion, while the broader product outcomes indicate substantial user adoption and savings activity.",
        supportingEvidence: [
          { type: "evidence", id: "ledger-plus-evidence-2" },
          { type: "outcome", id: "ledger-plus-outcome-1" },
          { type: "outcome", id: "ledger-plus-outcome-2" },
        ],
      },
    ],
    analyzedAt: "2026-09-21T12:32:58.863Z",
    modelUsed: "gpt-5.6-luna",
    promptVersion: "v1",
    invalidSupportingReferences: [],
    unsupportedCapabilityLabels: [],
  },
  {
    projectId: "glb-product-shots",
    capabilities: [
      {
        id: "glb-product-shots-capability-0",
        label: "Problem identification from product design work",
        description: "Demonstrates identifying a product opportunity while designing an experience involving 3D assets.",
        supportingEvidence: [{ type: "evidence", id: "glb-product-shots-evidence-1" }],
      },
      {
        id: "glb-product-shots-capability-1",
        label: "End-to-end product development",
        description: "Suggests taking an idea from an identified problem through to a working product.",
        supportingEvidence: [
          { type: "evidence", id: "glb-product-shots-evidence-1" },
          { type: "evidence", id: "glb-product-shots-evidence-2" },
        ],
      },
      {
        id: "glb-product-shots-capability-2",
        label: "AI-assisted development",
        description: "Demonstrates using Claude and Claude Code as part of building the plugin.",
        supportingEvidence: [{ type: "evidence", id: "glb-product-shots-evidence-3" }],
      },
      {
        id: "glb-product-shots-capability-3",
        label: "3D product imagery workflow design",
        description:
          "Demonstrates creating a workflow that supports GLB upload, viewing-angle and lighting adjustments, transparent backgrounds, and export of product images into Figma.",
        supportingEvidence: [{ type: "evidence", id: "glb-product-shots-evidence-4" }],
      },
      {
        id: "glb-product-shots-capability-4",
        label: "Public product launch and audience engagement",
        description:
          "Suggests publicly launching the product and generating measurable audience engagement through reactions and comments.",
        supportingEvidence: [{ type: "outcome", id: "glb-product-shots-outcome-1" }],
      },
    ],
    analyzedAt: "2026-09-21T12:23:54.626Z",
    modelUsed: "gpt-5.6-luna",
    promptVersion: "v1",
    invalidSupportingReferences: [],
    unsupportedCapabilityLabels: [],
  },
  {
    projectId: "quiet",
    capabilities: [
      {
        id: "quiet-capability-0",
        label: "Opportunity-cost communication",
        description:
          "The evidence demonstrates exploration of ways financial interfaces could make the consequences of spending more understandable before a purchase.",
        supportingEvidence: [
          { type: "evidence", id: "quiet-evidence-1" },
          { type: "evidence", id: "quiet-evidence-2" },
        ],
      },
      {
        id: "quiet-capability-1",
        label: "Behavioral decision framing",
        description:
          "The evidence suggests an ability to frame spending decisions in relation to longer-term goals, such as showing how a purchase could delay savings.",
        supportingEvidence: [{ type: "evidence", id: "quiet-evidence-2" }],
      },
      {
        id: "quiet-capability-2",
        label: "Interactive concept development",
        description:
          "The evidence demonstrates development of interactive product concepts focused on reducing friction around spending decisions.",
        supportingEvidence: [{ type: "evidence", id: "quiet-evidence-3" }],
      },
      {
        id: "quiet-capability-3",
        label: "Exploratory interaction testing",
        description:
          "The evidence suggests an iterative approach to exploring and testing different interaction approaches for spending decisions.",
        supportingEvidence: [{ type: "evidence", id: "quiet-evidence-3" }],
      },
    ],
    analyzedAt: "2026-09-21T12:33:05.847Z",
    modelUsed: "gpt-5.6-luna",
    promptVersion: "v1",
    invalidSupportingReferences: [],
    unsupportedCapabilityLabels: [],
  },
  {
    projectId: "montech",
    capabilities: [
      {
        id: "montech-capability-0",
        label: "Product experience design",
        description:
          "The evidence demonstrates work on product experiences, indicating involvement in shaping how users interact with the product.",
        supportingEvidence: [{ type: "evidence", id: "montech-evidence-1" }],
      },
      {
        id: "montech-capability-1",
        label: "Design system development",
        description:
          "The evidence suggests experience contributing to reusable design system patterns and components that support consistency across a product.",
        supportingEvidence: [
          { type: "evidence", id: "montech-evidence-1" },
          { type: "evidence", id: "montech-evidence-2" },
        ],
      },
      {
        id: "montech-capability-2",
        label: "Pattern and component reuse",
        description:
          "The evidence demonstrates creating reusable components and interaction patterns to improve consistency across product experiences.",
        supportingEvidence: [{ type: "evidence", id: "montech-evidence-2" }],
      },
    ],
    analyzedAt: "2026-09-21T12:33:12.090Z",
    modelUsed: "gpt-5.6-luna",
    promptVersion: "v1",
    invalidSupportingReferences: [],
    unsupportedCapabilityLabels: [],
  },
];
