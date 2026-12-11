"use client";

import { useCallback, useEffect, useState } from "react";
import { Opportunity } from "@/lib/types";
import { OpportunityIntelligencePayload } from "@/lib/opportunity-intelligence/types";
import { ApplicationStatus, OpportunityRecord, OpportunityRecords, OpportunitySnapshot, PreparationContent, emptyPreparation } from "./types";
import { readRecords, writeRecords } from "./storage";
import { ListingCheck, reconcileListing } from "./listing";

function snapshotFrom(opportunity: Opportunity): OpportunitySnapshot {
  return {
    id: opportunity.id,
    title: opportunity.title,
    company: opportunity.company,
    location: opportunity.location,
    source: opportunity.source,
    salaryMin: opportunity.salaryMin,
    salaryMax: opportunity.salaryMax,
    currency: opportunity.currency,
    salaryIsEstimate: opportunity.salaryIsEstimate,
    originalUrl: opportunity.originalUrl,
    applicationUrl: opportunity.applicationUrl,
    createdAt: opportunity.createdAt,
    description: opportunity.description,
    descriptionType: opportunity.descriptionType,
  };
}

function blankRecord(opportunity: Opportunity): OpportunityRecord {
  return {
    opportunity: snapshotFrom(opportunity),
    saved: false,
    status: "none",
    interestedAt: null,
    applicationOpenedAt: null,
    appliedAt: null,
    intelligence: null,
    preparation: emptyPreparation(),
    // A role the user acts on from the live feed was, by definition, just listed.
    listingStatus: null,
    listingCheckedAt: null,
  };
}

/** A record with nothing active left in it is dropped entirely — same rule storage.ts enforces on read. */
function pruneIfInert(records: OpportunityRecords, id: string): OpportunityRecords {
  const record = records[id];
  if (!record) return records;
  if (record.saved || record.status !== "none") return records;
  const next = { ...records };
  delete next[id];
  return next;
}

/**
 * The one canonical Applications state source — Saved, Interested, Applied, captured intelligence,
 * and user preparation content all live here, keyed by opportunity id. Mirrors
 * lib/search-preferences/useSearchPreferences.ts: same hydration pattern (render the empty default
 * on both server and first client paint, correct from localStorage in an effect), same
 * "everything goes through this hook, never localStorage directly" rule.
 */
export function useOpportunityRecords() {
  const [records, setRecordsState] = useState<OpportunityRecords>({});
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRecordsState(readRecords());
    setHydrated(true);
  }, []);

  const update = useCallback((updater: (prev: OpportunityRecords) => OpportunityRecords) => {
    setRecordsState((prev) => {
      const next = updater(prev);
      writeRecords(next);
      return next;
    });
  }, []);

  const getRecord = useCallback((id: string): OpportunityRecord | null => records[id] ?? null, [records]);
  const getStatus = useCallback((id: string): ApplicationStatus => records[id]?.status ?? "none", [records]);
  const isSaved = useCallback((id: string): boolean => records[id]?.saved ?? false, [records]);

  const toggleSaved = useCallback(
    (opportunity: Opportunity) => {
      update((prev) => {
        const existing = prev[opportunity.id] ?? blankRecord(opportunity);
        const updated: OpportunityRecord = { ...existing, saved: !existing.saved };
        const next = { ...prev, [opportunity.id]: updated };
        return pruneIfInert(next, opportunity.id);
      });
    },
    [update]
  );

  /** "I'm interested" — a state transition, not a boolean flip. Idempotent: re-marking an already-interested/applied opportunity does nothing (never regresses applied back to interested). */
  const markInterested = useCallback(
    (opportunity: Opportunity, intelligence?: OpportunityIntelligencePayload | null) => {
      update((prev) => {
        const existing = prev[opportunity.id] ?? blankRecord(opportunity);
        if (existing.status === "interested" || existing.status === "applied") {
          // Already active — only ever opportunistically refresh the captured intelligence, never the status/timestamp.
          if (!intelligence || existing.intelligence) return prev;
          return { ...prev, [opportunity.id]: { ...existing, intelligence } };
        }
        const updated: OpportunityRecord = {
          ...existing,
          opportunity: snapshotFrom(opportunity),
          status: "interested",
          interestedAt: new Date().toISOString(),
          intelligence: intelligence ?? existing.intelligence,
        };
        return { ...prev, [opportunity.id]: updated };
      });
    },
    [update]
  );

  /** Undo — drops back to "none". Preparation content and captured intelligence are kept, not deleted, in case it was a misclick. */
  const unmarkInterested = useCallback(
    (id: string) => {
      update((prev) => {
        const existing = prev[id];
        if (!existing || existing.status !== "interested") return prev;
        const updated: OpportunityRecord = { ...existing, status: "none", interestedAt: null };
        return pruneIfInert({ ...prev, [id]: updated }, id);
      });
    },
    [update]
  );

  const markApplied = useCallback(
    (id: string) => {
      update((prev) => {
        const existing = prev[id];
        if (!existing) return prev;
        return { ...prev, [id]: { ...existing, status: "applied", appliedAt: new Date().toISOString() } };
      });
    },
    [update]
  );

  /** "Continue to application" — records that the external application was opened. Deliberately leaves status alone: only an explicit "Yes, mark as applied" moves a record to applied. */
  const recordApplicationOpened = useCallback(
    (id: string) => {
      update((prev) => {
        const existing = prev[id];
        if (!existing || existing.status !== "interested") return prev;
        return { ...prev, [id]: { ...existing, applicationOpenedAt: new Date().toISOString() } };
      });
    },
    [update]
  );

  /** Undo for an accidental "Mark as applied" — reverts to interested, keeps interestedAt as it was. */
  const unmarkApplied = useCallback(
    (id: string) => {
      update((prev) => {
        const existing = prev[id];
        if (!existing || existing.status !== "applied") return prev;
        return { ...prev, [id]: { ...existing, status: "interested", appliedAt: null } };
      });
    },
    [update]
  );

  /** Opportunistic capture only — never fetched for this purpose. Only writes if this opportunity already has a record (saved, interested, or applied) and doesn't already have intelligence captured. */
  const captureIntelligence = useCallback(
    (id: string, intelligence: OpportunityIntelligencePayload) => {
      update((prev) => {
        const existing = prev[id];
        if (!existing || existing.intelligence) return prev;
        return { ...prev, [id]: { ...existing, intelligence } };
      });
    },
    [update]
  );

  const updatePreparation = useCallback(
    (id: string, patch: Partial<PreparationContent>) => {
      update((prev) => {
        const existing = prev[id];
        if (!existing) return prev;
        return { ...prev, [id]: { ...existing, preparation: { ...existing.preparation, ...patch } } };
      });
    },
    [update]
  );

  /** Applies provider feed checks. "unknown" (fetch failed / not checkable) leaves a record exactly as it was. */
  const applyListingChecks = useCallback(
    (checks: Record<string, ListingCheck>, checkedAt: string) => {
      update((prev) => {
        let changed = false;
        const next = { ...prev };
        for (const [id, check] of Object.entries(checks)) {
          const record = prev[id];
          if (!record) continue;
          const reconciled = reconcileListing(record, check, checkedAt);
          if (reconciled !== record) {
            next[id] = reconciled;
            changed = true;
          }
        }
        return changed ? next : prev;
      });
    },
    [update]
  );

  return {
    records,
    hydrated,
    applyListingChecks,
    getRecord,
    getStatus,
    isSaved,
    toggleSaved,
    markInterested,
    unmarkInterested,
    markApplied,
    unmarkApplied,
    recordApplicationOpened,
    captureIntelligence,
    updatePreparation,
  };
}
