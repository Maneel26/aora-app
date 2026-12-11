"use client";

import { useEffect } from "react";
import { OpportunityRecords } from "./types";
import { ListingCheck } from "./listing";

const CHECKABLE = /^(greenhouse|ashby|lever|workable):/;

/**
 * Reconciles known records against their providers' current feeds whenever `trigger` changes (the
 * Opportunities refresh time, or page mount elsewhere). Only ATS-sourced ids are sent; a failed
 * request changes nothing.
 */
export function useListingReconciliation(
  records: OpportunityRecords,
  hydrated: boolean,
  applyListingChecks: (checks: Record<string, ListingCheck>, checkedAt: string) => void,
  trigger: unknown = null
) {
  const ids = Object.keys(records).filter((id) => CHECKABLE.test(id)).sort();
  const idsKey = ids.join("|");

  useEffect(() => {
    if (!hydrated || ids.length === 0) return;
    let ignore = false;
    fetch("/api/opportunities/listing-status", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }) })
      .then((res) => (res.ok ? (res.json() as Promise<{ checks: Record<string, ListingCheck>; checkedAt: string }>) : null))
      .then((data) => {
        if (!ignore && data) applyListingChecks(data.checks, data.checkedAt);
      })
      .catch(() => {
        // Network failure: keep every record's previous state.
      });
    return () => {
      ignore = true;
    };
    // ids is represented by idsKey; applyListingChecks is a stable callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, idsKey, trigger]);
}
