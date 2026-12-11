import { extractText, getDocumentProxy } from "unpdf";
import { EXTRACTION_LIMITS, ExtractionInputError } from "./limits";

/** A real PDF (magic bytes, not just the extension/MIME type), within the size limit. */
export function checkPdfBytes(bytes: Uint8Array): void {
  if (bytes.byteLength === 0) throw new ExtractionInputError("The file is empty.");
  if (bytes.byteLength > EXTRACTION_LIMITS.pdfBytes) throw new ExtractionInputError("PDFs must be 5 MB or smaller.");
  const magic = String.fromCharCode(...bytes.subarray(0, 5));
  if (magic !== "%PDF-") throw new ExtractionInputError("That file isn't a PDF.");
}

/**
 * Text from a PDF, in memory only — the file is never written anywhere. Image-only (scanned) PDFs
 * have no text layer and are refused rather than guessed at.
 */
export async function pdfToText(bytes: Uint8Array): Promise<string> {
  checkPdfBytes(bytes);
  let pdf;
  try {
    pdf = await getDocumentProxy(bytes);
  } catch {
    throw new ExtractionInputError("Aora couldn't open that PDF.");
  }
  if (pdf.numPages > EXTRACTION_LIMITS.pdfPages) throw new ExtractionInputError(`CVs must be ${EXTRACTION_LIMITS.pdfPages} pages or fewer.`);
  const { text } = await extractText(pdf, { mergePages: true });
  const clean = text.replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (clean.length < EXTRACTION_LIMITS.minTextChars) throw new ExtractionInputError("Aora couldn't read text from this PDF — it may be a scanned image.");
  if (clean.length > EXTRACTION_LIMITS.textChars) throw new ExtractionInputError("This CV has more text than Aora can process at once.");
  return clean;
}
