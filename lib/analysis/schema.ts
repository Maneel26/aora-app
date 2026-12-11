import { z } from "zod";

const REQUIREMENT_CATEGORIES = [
  "seniority",
  "domain",
  "responsibility",
  "tool",
  "interaction_design",
  "visual_ui",
  "design_system",
  "collaboration",
  "technical",
  "ai",
  "research",
  "prototyping",
  "leadership",
  "other",
] as const;

const ROLE_CONTEXT_ASPECTS = ["product_domain", "company_context", "team_context", "working_environment"] as const;

export const ExtractedRequirementSchema = z.object({
  category: z.enum(REQUIREMENT_CATEGORIES),
  summary: z.string(),
  sourceExcerpts: z.array(z.string()),
  importance: z.enum(["required", "preferred", "unclear"]),
});

export const RoleContextItemSchema = z.object({
  aspect: z.enum(ROLE_CONTEXT_ASPECTS),
  summary: z.string(),
  sourceExcerpts: z.array(z.string()),
});

export const ClassificationEvidenceSchema = z.object({
  text: z.string(),
  source: z.enum(["metadata", "listing_text"]),
});

export const AnalysisResultSchema = z.object({
  roleClassification: z.object({
    value: z.enum(["digital_product_design", "adjacent", "not_relevant", "uncertain"]),
    evidence: z.array(ClassificationEvidenceSchema),
  }),
  roleContext: z.array(RoleContextItemSchema),
  requirements: z.array(ExtractedRequirementSchema),
  sponsorshipMention: z.object({
    status: z.enum(["confirmed", "unavailable", "not_stated"]),
    evidence: z.string().nullable().optional(),
  }),
});
