import { MatchRelationship } from "@/lib/evidence-matching/types";

/** Human-readable, never a score — these are qualitative judgements the matcher made, not ratings. */
export const RELATIONSHIP_LABEL: Record<MatchRelationship, string> = {
  direct: "Direct evidence",
  related: "Related experience",
  limited: "Limited evidence",
  none: "No evidence found",
};

/**
 * Typography only — no red/amber/green, no icons standing in for a verdict. The label steps down
 * through the neutral ink ramp. It's never set in the accent: at 3.8:1 the accent fails contrast
 * as small text (Visual Pass 1).
 */
export const RELATIONSHIP_LABEL_CLASS: Record<MatchRelationship, string> = {
  direct: "text-ink",
  related: "text-ink-secondary",
  limited: "text-ink-tertiary",
  none: "text-ink-tertiary",
};

/**
 * The evidence rule — Aora's one signature use of the accent: only "direct" evidence gets it, so it
 * keeps meaning something. The other tiers step down through neutral rules.
 */
export const RELATIONSHIP_RULE_CLASS: Record<MatchRelationship, string> = {
  direct: "border-accent",
  related: "border-border-strong",
  limited: "border-border",
  none: "border-transparent",
};
