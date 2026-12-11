import { SponsorshipStatus } from "@/lib/types";

/**
 * Deterministic, evidence-carrying read of what a FULL job description explicitly says about visa
 * sponsorship (Stage 32). It exists so the feed can prioritise/hide by sponsorship without an AI
 * call per listing; the drawer's per-role Analyzer V3 read is unchanged and still authoritative there.
 *
 * Rules:
 * - Only an explicit sentence counts. Silence → "not_stated", never "unavailable".
 * - "Must have the right to work in the UK" alone is NOT a sponsorship statement → "not_stated".
 * - A listing with both an offering and a ruling-out sentence is ambiguous → "not_stated".
 * - Aora V1 is UK-only, so statements are read for a UK candidate. An offer scoped to another
 *   country ("we can sponsor visas to Germany") is not a UK offer; if the same sentence says everyone
 *   else needs existing right to work, it's an explicit UK ruling-out, otherwise it's ignored. A
 *   ruling-out scoped to another country ("we can't sponsor in the US") says nothing about the UK.
 * - The matched sentence is returned verbatim as evidence.
 */

export interface SponsorshipRead {
  status: SponsorshipStatus;
  evidence: string | null;
}

const MENTIONS = /\bsponsor(s|ed|ing|ship)?\b/i;

const RULED_OUT: RegExp[] = [
  // "We are unable to offer visa sponsorship", "we do not sponsor visas", "cannot provide sponsorship"
  /\b(unable|not able|cannot|can't|can not|do not|don't|does not|doesn't|will not|won't|not in a position)\b[^.]{0,50}?\bsponsor(s|ship|ing)?\b/i,
  /\bno\s+(visa\s+|work\s+permit\s+)?sponsorship\b/i,
  /\bsponsorship\s+(is\s+)?(not|un)\s*available\b/i,
  /\bsponsorship\s+(is\s+)?not\s+(offered|provided|possible)\b/i,
  // "…right to work in the UK without the need for sponsorship"
  /\bwithout\s+(the\s+need\s+for\s+|requiring\s+|needing\s+|requirement\s+for\s+)?(visa\s+|employer\s+)?sponsorship\b/i,
  /\bnot\s+(currently\s+)?(offer|provide|support)(ing)?\s+(visa\s+)?sponsorship\b/i,
];

const OFFERED: RegExp[] = [
  /\b(visa\s+)?sponsorship\s+(is\s+|can\s+be\s+|may\s+be\s+)?(available|offered|provided|possible)\b/i,
  /\b(offer|offers|offering|provide|provides|providing|support|supports|supporting)\s+(visa\s+|skilled\s+worker\s+(visa\s+)?)?sponsorship\b/i,
  /\b(we|can|will|able to|happy to|open to)\b[^.]{0,30}?\bsponsor\b[^.]{0,30}\b(visa|visas|work permit|candidates|applicants|right to work)\b/i,
  /\blicen[sc]ed\s+(visa\s+|skilled\s+worker\s+|uk\s+)?sponsor\b/i,
];

const UK_NAMED = /\b(uk|u\.k\.|united kingdom|britain|england|scotland|wales|northern ireland)\b/i;
const NON_UK_SCOPE =
  /\bsponsor\w*\b[^.]{0,40}?\b(to|for|in|into)\s+(the\s+)?(germany|us|usa|u\.s\.|united states|canada|ireland|netherlands|france|spain|portugal|poland|india|australia|singapore|eu|european union)\b/i;
const EVERYONE_ELSE_NEEDS_RIGHT_TO_WORK = /\b(any other|all other|other)\s+countr(y|ies)\b|\belsewhere\b/i;

function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.replace(/\s+/g, " ").trim())
    .filter((s) => s.length > 0);
}

function trimEvidence(sentence: string): string {
  return sentence.length > 280 ? `${sentence.slice(0, 277)}…` : sentence;
}

export function readSponsorship(description: string | null | undefined): SponsorshipRead {
  if (!description) return { status: "not_stated", evidence: null };

  let offered: string | null = null;
  let ruledOut: string | null = null;
  for (const sentence of sentences(description)) {
    if (!MENTIONS.test(sentence)) continue;
    // A ruling-out sentence is never also read as an offer ("we do not offer sponsorship").
    const scopedElsewhere = NON_UK_SCOPE.test(sentence) && !UK_NAMED.test(sentence);
    if (RULED_OUT.some((re) => re.test(sentence))) {
      // "We can't sponsor visas in the US" says nothing about the UK.
      if (scopedElsewhere) continue;
      ruledOut ??= sentence;
    } else if (OFFERED.some((re) => re.test(sentence))) {
      if (scopedElsewhere) {
        if (EVERYONE_ELSE_NEEDS_RIGHT_TO_WORK.test(sentence) && /right to work/i.test(sentence)) ruledOut ??= sentence;
        continue;
      }
      offered ??= sentence;
    }
  }

  if (offered && ruledOut) return { status: "not_stated", evidence: null };
  if (ruledOut) return { status: "unavailable", evidence: trimEvidence(ruledOut) };
  if (offered) return { status: "confirmed", evidence: trimEvidence(offered) };
  return { status: "not_stated", evidence: null };
}
