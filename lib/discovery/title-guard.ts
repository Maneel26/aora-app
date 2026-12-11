/**
 * A narrow, deterministic pre-filter for the small set of title patterns that are almost never a
 * digital product design role — catching Adzuna's lexical false positives (its `what` search
 * matches individual words, not role intent, so a search for "Product Designer" also returns
 * "Product Design Engineer" or "Product Design Teacher").
 *
 * This is NOT a relevance classifier and must never grow into one. It only removes near-certain
 * non-matches by checking what job FUNCTION the title's tail names — never generic domain/context
 * words like "Retail" or "Manufacturing" in isolation, which can legitimately appear in a relevant
 * title ("Product Designer – Retail Experience" is a real digital product design role at a retail
 * company, not a retail designer). Anything not caught here — including genuinely ambiguous titles
 * — passes through untouched for the separate, AI-based classification layer (OpportunityAnalyzer)
 * to judge. Discovery relevance ("is this the kind of role I asked for") and evidence matching
 * ("what supports it") stay different systems; this module only ever touches the former.
 */

import { Opportunity } from "@/lib/types";

// Job-function words that, as the LAST word of a title (after normalizing away trailing
// decorations like "(Manufacturing)" or "- London"), reliably signal a different job function
// entirely — not a weaker/stronger flavour of product design, a different discipline. Deliberately
// short: every addition here needs the same one-word, title-final confidence bar.
const REJECT_TAIL_WORDS = ["engineer", "technician", "teacher", "tutor", "lecturer", "instructor"];

const REJECT_TAIL_PATTERN = new RegExp(`\\b(${REJECT_TAIL_WORDS.join("|")})\\b\\s*$`, "i");

// Trailing "(...)" / "[...]" qualifier — "Product Design Lecturer (Part Time)" → "...Lecturer".
const TRAILING_QUALIFIER_PATTERN = /\s*[([][^)\]]*[)\]]\s*$/;

// Trailing " - X" / " – X" / " — X" / " | X" decoration — location or work-arrangement suffixes
// like "- London" or "– Birmingham". Requires the delimiter to be space-separated (never matches
// inside a hyphenated compound word like "co-founder") and at least one word to remain before it,
// so it never strips a title down to nothing. Deliberately structural, not a location database:
// it removes whatever trails the last separator without trying to recognise it as a real place.
const TRAILING_DECORATION_PATTERN = /\s[-–—|]\s+\S.*$/;

const MAX_NORMALIZE_PASSES = 4;

/**
 * Repeatedly strips trailing decorations — a parenthetical qualifier, a dash/pipe-delimited
 * location or work-arrangement suffix, or both chained together ("Product Design Engineer -
 * London (Remote)") — until neither pattern applies, so the tail-word check sees the underlying
 * role title rather than whatever's been appended to describe where or how it's worked. Each pass
 * strictly shortens the string, so the pass cap is a safety margin, not something real titles hit.
 */
function normalizeForGuard(title: string): string {
  let core = title.trim();
  for (let i = 0; i < MAX_NORMALIZE_PASSES; i++) {
    const withoutQualifier = core.replace(TRAILING_QUALIFIER_PATTERN, "").trim();
    if (withoutQualifier !== core && withoutQualifier.length > 0) {
      core = withoutQualifier;
      continue;
    }
    const withoutDecoration = core.replace(TRAILING_DECORATION_PATTERN, "").trim();
    if (withoutDecoration !== core && withoutDecoration.length > 0) {
      core = withoutDecoration;
      continue;
    }
    break;
  }
  return core;
}

export function isObviousNonMatch(title: string): boolean {
  const core = normalizeForGuard(title);
  return REJECT_TAIL_PATTERN.test(core);
}

export function applyTitleGuard(opportunities: Opportunity[]): Opportunity[] {
  return opportunities.filter((o) => !isObviousNonMatch(o.title));
}
