import { decodeHtmlEntities } from "./html-entities";

/**
 * Deterministic, non-AI conversion of a JobPosting.description HTML fragment into plain text.
 * This is not a summarizer and must never behave like one — every word that survives is a literal
 * copy of the source markup's text content, so the result stays usable as source evidence (the
 * same excerpt-verbatim requirement the rest of the analysis pipeline already relies on). Block
 * elements (paragraphs, list items, headings, line breaks) become line breaks so the result stays
 * readable; everything else is just tag-stripped.
 */
export function htmlDescriptionToText(html: string): string {
  let text = html;

  // Defensive: description fields shouldn't contain script/style, but strip content-and-all if present.
  text = text.replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/gi, "");

  text = text.replace(/<\s*br\s*\/?>/gi, "\n");
  text = text.replace(/<\s*li[^>]*>/gi, "\n- ");
  // Closing </li> deliberately doesn't add its own newline — the next <li> (or the list's closing
  // tag below) already provides the separator, so a "\n- item\n\n- item" double-gap never happens.
  text = text.replace(/<\/\s*(p|div|h[1-6]|tr|ul|ol)\s*>/gi, "\n");
  text = text.replace(/<\s*h[1-6][^>]*>/gi, "\n");

  // Strip every remaining tag (opening or closing).
  text = text.replace(/<[^>]+>/g, "");

  text = decodeHtmlEntities(text);

  text = text
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  return text;
}
