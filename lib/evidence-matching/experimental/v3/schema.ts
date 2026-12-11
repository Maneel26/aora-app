// RESEARCH-ONLY — Stage 8's Matcher V3. See types.ts in this folder for context.
import { z } from "zod";

export const MatchSupportingEvidenceSchema = z.object({
  projectId: z.string(),
  type: z.enum(["evidence", "outcome"]),
  id: z.string(),
});

export const RequirementFacetCoverageSchema = z.object({
  facet: z.string(),
  projectIds: z.array(z.string()),
});

export const SelectionSummarySchema = z.object({
  requirementFacets: z.array(z.string()),
  selectedCoverage: z.array(RequirementFacetCoverageSchema),
});

export const MatchDraftSchema = z.object({
  requirementId: z.string(),
  relationship: z.enum(["direct", "related", "limited", "none"]),
  capabilityIds: z.array(z.string()),
  supportingEvidence: z.array(MatchSupportingEvidenceSchema),
  selectionSummary: SelectionSummarySchema,
  explanation: z.string(),
});

export const AnalysisResultSchema = z.object({
  matches: z.array(MatchDraftSchema),
});
