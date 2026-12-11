import { OpportunityIntelligencePayload } from "@/lib/opportunity-intelligence/types";

/**
 * Stage 46D: a per-page-load memory of intelligence this visitor has already received, so reopening
 * a role (or switching back to it) shows its analysis straight away — no loading state, and no
 * reveal replayed for something already read. It mirrors the server's in-memory cache semantics:
 * nothing persists across a reload, and nothing is shared between visitors.
 */
const received = new Map<string, OpportunityIntelligencePayload>();

export function rememberIntelligence(opportunityId: string, payload: OpportunityIntelligencePayload): void {
  received.set(opportunityId, payload);
}

export function recallIntelligence(opportunityId: string | null | undefined): OpportunityIntelligencePayload | undefined {
  return opportunityId ? received.get(opportunityId) : undefined;
}

/** Test-only: forget everything (the module lives for the whole page). */
export function clearIntelligenceMemory(): void {
  received.clear();
}

/** Fixed reveal rhythm (Stage 46D): steps start 16ms apart, capped at step 9, each lasting
    --motion-fast (140ms) — so the last piece settles by ~284ms, inside the 300ms budget. */
export const REVEAL_STEP_MS = 16;
export const REVEAL_MAX_STEP = 9;

export function revealStep(step: number): number {
  return Math.max(0, Math.min(REVEAL_MAX_STEP, Math.floor(step)));
}
