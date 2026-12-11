import { z } from "zod";

export const MatchSupportingEvidenceSchema = z.object({
  projectId: z.string(),
  type: z.enum(["evidence", "outcome"]),
  id: z.string(),
});

export const MatchDraftSchema = z.object({
  requirementId: z.string(),
  relationship: z.enum(["direct", "related", "limited", "none"]),
  capabilityIds: z.array(z.string()),
  supportingEvidence: z.array(MatchSupportingEvidenceSchema),
  explanation: z.string(),
});

export const AnalysisResultSchema = z.object({
  matches: z.array(MatchDraftSchema),
});
