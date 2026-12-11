/** Authoring-flow limits. Oversized input is refused with a clear message, never truncated. */
export const EXTRACTION_LIMITS = {
  pdfBytes: 5 * 1024 * 1024,
  pdfPages: 12,
  /** Below this, a PDF almost certainly has no text layer (scanned image). */
  minTextChars: 200,
  textChars: 40_000,
  portfolioBytes: 3 * 1024 * 1024,
  portfolioTimeoutMs: 10_000,
  portfolioRedirects: 3,
} as const;

export class ExtractionInputError extends Error {}
