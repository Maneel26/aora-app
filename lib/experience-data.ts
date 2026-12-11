import { EvidenceProject, EvidenceStatement, OutcomeStatement } from "./experience-types";

/**
 * The high-level themes shown in the "Experience overview" section.
 * For this stage these are curated by hand — a rollup of the more granular,
 * project-specific themes below. Once real analysis exists, this would be
 * computed rather than authored.
 */
export const HIGH_LEVEL_THEMES = [
  "Fintech",
  "Consumer products",
  "AI-assisted building",
  "0→1 products",
  "Design systems",
  "Growth",
  "Product strategy",
];

// Seed data predates per-statement timestamps — this is a placeholder, not a claim about when these were written.
const SEED_ADDED_AT = "2026-01-01T00:00:00.000Z";

function evidence(id: string, text: string): EvidenceStatement {
  return { id, text, sourceType: "user_provided", addedAt: SEED_ADDED_AT };
}

function outcome(id: string, text: string): OutcomeStatement {
  return { id, text, sourceType: "user_provided", addedAt: SEED_ADDED_AT };
}

export const initialProjects: EvidenceProject[] = [
  {
    id: "ledger-plus",
    name: "Ledger+",
    product: "Consumer fintech savings product.",
    evidence: [
      evidence("ledger-plus-evidence-1", "Led product design across mobile experiences and admin dashboards."),
      evidence("ledger-plus-evidence-2", "Redesigned onboarding after identifying significant drop-off."),
      evidence("ledger-plus-evidence-3", "Introduced BVN lookup and reduced unnecessary KYC friction."),
    ],
    outcomes: [
      outcome("ledger-plus-outcome-1", "Signup conversion increased 17% in the first two weeks after the change."),
      outcome("ledger-plus-outcome-2", "Product reached 15,500+ users and ₦1.4B saved in its first 64 days."),
    ],
    themes: ["Fintech", "Consumer product", "Onboarding", "KYC", "Growth", "Product strategy", "Mobile", "Cross-functional collaboration"],
    originSourceType: "user_provided",
  },
  {
    id: "glb-product-shots",
    name: "GLB Product Shots",
    product: "Figma plugin for creating product imagery directly from GLB 3D files.",
    evidence: [
      evidence("glb-product-shots-evidence-1", "Identified the problem while designing a product experience involving 3D assets."),
      evidence("glb-product-shots-evidence-2", "Took the idea from problem to working product."),
      evidence("glb-product-shots-evidence-3", "Built the plugin using AI-assisted development with Claude / Claude Code."),
      evidence(
        "glb-product-shots-evidence-4",
        "Users can upload GLB files, adjust viewing angle and lighting, create transparent backgrounds and export product images into Figma."
      ),
    ],
    outcomes: [outcome("glb-product-shots-outcome-1", "Public launch generated 131+ reactions and 20+ comments.")],
    themes: ["AI-assisted development", "0→1 product", "Prototyping", "Figma", "3D", "Product thinking", "Building"],
    originSourceType: "user_provided",
  },
  {
    id: "quiet",
    name: "Quiet",
    product: "Personal finance concept designed around understanding the consequence of spending before making a purchase.",
    evidence: [
      evidence("quiet-evidence-1", "Explored how financial interfaces could communicate opportunity cost before spending."),
      evidence("quiet-evidence-2", "Designed consequence framing such as showing how a purchase could delay a savings goal."),
      evidence(
        "quiet-evidence-3",
        "Developed interactive product concepts and tested different ways of reducing friction around spending decisions."
      ),
    ],
    outcomes: [],
    themes: ["Fintech", "Behavioural design", "Consumer product", "Product strategy", "Interaction design", "0→1"],
    originSourceType: "user_provided",
  },
  {
    id: "montech",
    name: "Montech",
    product: "Product design and design system work.",
    evidence: [
      evidence("montech-evidence-1", "Worked on product experiences and reusable design system patterns."),
      evidence("montech-evidence-2", "Created reusable components and interaction patterns to improve consistency across the product."),
    ],
    outcomes: [],
    themes: ["Design systems", "Components", "Product design", "Consistency"],
    originSourceType: "user_provided",
  },
];
