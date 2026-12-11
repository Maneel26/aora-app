import { MatchRelationship } from "@/lib/evidence-matching/types";
import { RELATIONSHIP_LABEL } from "./relationship";

/**
 * The matcher's own relationship word, as a small tinted label — a restrained semantic cue for
 * scanning, never a score or a ranking. Direct = soft green, Related = soft indigo, Limited = soft
 * amber, None = muted neutral. Text always carries the meaning; colour only reinforces it.
 */
const TIER_CLASS: Record<MatchRelationship, string> = {
  direct: "bg-success-soft text-success",
  related: "bg-accent-soft text-accent-strong",
  limited: "bg-warning-soft text-warning",
  none: "bg-paper-selected text-ink-tertiary",
};

// Neutral variant (Application Workspace, Stage 36): the same words, no colour — differentiated only
// by weight and ink, so nothing reads as a colour-coded score.
const NEUTRAL_CLASS: Record<MatchRelationship, string> = {
  direct: "bg-paper-selected text-ink",
  related: "bg-paper-selected text-ink-secondary",
  limited: "bg-paper-selected text-ink-secondary",
  none: "bg-paper-selected text-ink-tertiary",
};

export function TierLabel({ relationship, className = "", neutral = false }: { relationship: MatchRelationship | null; className?: string; neutral?: boolean }) {
  const tier = relationship ?? "none";
  return (
    <span className={`inline-flex h-5 shrink-0 items-center whitespace-nowrap rounded-[4px] px-1.5 text-caption font-medium leading-none ${(neutral ? NEUTRAL_CLASS : TIER_CLASS)[tier]} ${className}`}>
      {RELATIONSHIP_LABEL[tier]}
    </span>
  );
}
