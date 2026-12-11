import { z } from "zod";

const Statement = z.object({ text: z.string(), sourceExcerpt: z.string() });

/** Draft shape only — the model never produces ids, dates or trust decisions. */
export const ExtractionResultSchema = z.object({
  candidate: z.object({ name: z.string().nullable(), headline: z.string().nullable() }),
  projects: z.array(
    z.object({
      name: z.string(),
      organisation: z.string().nullable(),
      role: z.string().nullable(),
      context: z.string(),
      evidence: z.array(Statement),
      outcomes: z.array(Statement),
    })
  ),
});

export type ExtractionResult = z.infer<typeof ExtractionResultSchema>;
