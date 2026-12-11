"use client";

import { CSSProperties, useState } from "react";
import { IntelligenceState } from "./useOpportunityIntelligence";
import { revealStep } from "./intelligenceCache";

/**
 * True only for the surface that was on screen while Aora was reading AND the result has just
 * arrived from the network. A tab opened afterwards, a role reopened from memory, or a re-render
 * never replays the reveal (Stage 46D). Uses React's "adjust state during render" pattern.
 */
export function useArrivalReveal(state: IntelligenceState): boolean {
  const [sawReading, setSawReading] = useState(state.status === "loading");
  if (state.status === "loading" && !sawReading) setSawReading(true);
  return sawReading && state.status === "loaded" && state.fresh;
}

/** Class + inline step for one revealed piece; nothing at all when not revealing. */
export function reveal(active: boolean, step: number): { className: string; style?: CSSProperties } {
  if (!active) return { className: "" };
  return { className: "motion-reveal", style: { "--reveal-step": revealStep(step) } as CSSProperties };
}
