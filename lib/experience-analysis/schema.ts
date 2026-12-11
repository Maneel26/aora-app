import { z } from "zod";

export const SupportingReferenceSchema = z.object({
  type: z.enum(["evidence", "outcome"]),
  id: z.string(),
});

export const CapabilitySchema = z.object({
  label: z.string(),
  description: z.string(),
  supportingEvidence: z.array(SupportingReferenceSchema),
});

export const AnalysisResultSchema = z.object({
  capabilities: z.array(CapabilitySchema),
});
