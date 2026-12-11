"use client";

import { useEffect, useState } from "react";
import { Opportunity } from "@/lib/types";
import { OpportunityIntelligencePayload } from "@/lib/opportunity-intelligence/types";
import { recallIntelligence, rememberIntelligence } from "./intelligenceCache";

export type IntelligenceState =
  | { status: "loading" }
  | { status: "failed" }
  /** `fresh`: just arrived from the network while the reading state was showing (Stage 46D) —
      false when recalled from this page's memory, so nothing replays. */
  | { status: "loaded"; payload: OpportunityIntelligencePayload; fresh: boolean };

function initialState(opportunityId: string | null | undefined): IntelligenceState {
  const known = recallIntelligence(opportunityId);
  return known ? { status: "loaded", payload: known, fresh: false } : { status: "loading" };
}

export interface AnalyzedSummary {
  requirementsWithEvidence: number;
  totalRequirements: number;
  /** Distinct project names cited across this opportunity's requirement evidence, in first-seen order — real citations only, never a ranked or scored list. */
  projectNames: string[];
  /** True only when OpportunityAnalysis's own classification came back `not_relevant` — read
      opportunistically from intelligence already fetched for this card, never a new AI call made
      for this purpose. Used to de-emphasise (never remove) the card in the feed. */
  notRelevant: boolean;
  /** True only when the listing explicitly states sponsorship is unavailable — never inferred from
      silence (absence stays `false`). Combined with the Search Brief's own
      "hide roles that explicitly say sponsorship is unavailable" preference to decide exclusion. */
  sponsorshipExplicitlyUnavailable: boolean;
}

function summarize(payload: OpportunityIntelligencePayload): AnalyzedSummary {
  const sponsorshipExplicitlyUnavailable = payload.sponsorship.status === "unavailable";

  if (payload.status !== "available") {
    return {
      requirementsWithEvidence: 0,
      totalRequirements: 0,
      projectNames: [],
      notRelevant: payload.reason === "not_relevant",
      sponsorshipExplicitlyUnavailable,
    };
  }

  const projectNames: string[] = [];
  for (const requirement of payload.requirements) {
    for (const item of requirement.evidence) {
      if (!projectNames.includes(item.projectName)) projectNames.push(item.projectName);
    }
  }
  return {
    requirementsWithEvidence: payload.requirements.filter((r) => r.evidence.length > 0).length,
    totalRequirements: payload.requirements.length,
    projectNames,
    notRelevant: false,
    sponsorshipExplicitlyUnavailable,
  };
}

/**
 * Owns the async fetch lifecycle for one opportunity's intelligence. Lifted out of the old
 * OpportunityInsights component so the sheet can call it once and share the result between the
 * Aora tab's content and the card's summary line (via `onAnalyzed`), instead of duplicating the
 * fetch. Accepts a nullable opportunity so the sheet can call this hook unconditionally (Rules of
 * Hooks) even before anything has ever been opened.
 */
export function useOpportunityIntelligence(
  opportunity: Opportunity | null,
  onAnalyzed?: (summary: AnalyzedSummary, payload: OpportunityIntelligencePayload) => void
) {
  const [state, setState] = useState<IntelligenceState>(() => initialState(opportunity?.id));
  const [attempt, setAttempt] = useState(0);
  const [trackedId, setTrackedId] = useState<string | null>(opportunity?.id ?? null);

  // Reset to loading the moment the opportunity itself changes — done here, during render (the
  // React-sanctioned "adjusting state" pattern), rather than as a setState inside the effect
  // below, so there's no one-frame flash of the previous opportunity's resolved state.
  if ((opportunity?.id ?? null) !== trackedId) {
    setTrackedId(opportunity?.id ?? null);
    setState(initialState(opportunity?.id));
  }

  useEffect(() => {
    if (!opportunity) return;
    // Already read on this page: report it to the parent (its card summary may have been reset by a
    // remount) and skip the request entirely.
    const known = recallIntelligence(opportunity.id);
    if (known) {
      onAnalyzed?.(summarize(known), known);
      return;
    }
    let ignore = false;

    fetch("/api/opportunities/intelligence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // The server looks the listing up on its own board by id — no listing text is sent.
      body: JSON.stringify({ id: opportunity.id }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("request failed");
        return res.json() as Promise<OpportunityIntelligencePayload>;
      })
      .then((payload) => {
        rememberIntelligence(opportunity.id, payload);
        if (ignore) return;
        setState({ status: "loaded", payload, fresh: true });
        onAnalyzed?.(summarize(payload), payload);
      })
      .catch(() => {
        if (!ignore) setState({ status: "failed" });
      });

    return () => {
      ignore = true;
    };
    // Re-fetch when the opportunity itself changes (by id) or on an explicit retry — `opportunity`
    // and `onAnalyzed` are intentionally excluded: the id captures the only change that should
    // trigger a new request, and onAnalyzed is a stable callback from the parent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opportunity?.id, attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt((a) => a + 1);
  }

  return { state, retry };
}
