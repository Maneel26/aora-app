/**
 * Display-only structuring of a job description's plain text into paragraphs, lists and headings
 * (Visual Pass 1). Never rewrites words and never touches the stored `Opportunity.description`:
 * every block's text is a verbatim line from the source.
 *
 * Headings are never invented — a line is only treated as a heading when the source itself already
 * reads as one: a short line ending in a colon ("Why this role is special:"), or a short line with
 * no sentence punctuation that directly introduces a bulleted list ("What you'll do"). Anything
 * uncertain stays a paragraph.
 */

export type DescriptionBlock = { type: "heading"; text: string } | { type: "paragraph"; text: string } | { type: "list"; items: string[] };

// "- item", "• item", "* item", "· item", "▪ item", "– item" — the markers plain-text job
// descriptions (and lib/enrichment/html-to-text.ts's own "- " list output) actually use.
const BULLET_PATTERN = /^[-•*·▪–]\s+(.+)$/;
const HEADING_MAX_LENGTH = 80;
const LIST_INTRO_MAX_LENGTH = 60;

function bulletText(line: string): string | null {
  const match = line.match(BULLET_PATTERN);
  return match ? match[1].trim() : null;
}

function looksLikeHeading(line: string, nextNonBlank: string | undefined): boolean {
  if (line.length <= HEADING_MAX_LENGTH && line.endsWith(":")) return true;
  const introducesList = nextNonBlank !== undefined && bulletText(nextNonBlank) !== null;
  return introducesList && line.length <= LIST_INTRO_MAX_LENGTH && !/[.!?,;]$/.test(line);
}

export function toDescriptionBlocks(text: string | null | undefined): DescriptionBlock[] {
  if (!text) return [];
  const lines = text.split(/\r?\n/).map((l) => l.trim());
  const blocks: DescriptionBlock[] = [];
  let list: string[] | null = null;

  const closeList = () => {
    if (list && list.length > 0) blocks.push({ type: "list", items: list });
    list = null;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.length === 0) {
      closeList();
      continue;
    }

    const item = bulletText(line);
    if (item !== null) {
      (list ??= []).push(item);
      continue;
    }

    closeList();
    const nextNonBlank = lines.slice(i + 1).find((l) => l.length > 0);
    blocks.push(looksLikeHeading(line, nextNonBlank) ? { type: "heading", text: line } : { type: "paragraph", text: line });
  }
  closeList();
  return blocks;
}
