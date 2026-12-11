import { OpportunityRecord } from "./types";

/** What one provider-feed check says about one opportunity id (see lib/jobs/listing-status.ts). */
export type ListingCheck = "listed" | "not_listed" | "deadline_passed" | "unknown";

/**
 * Pure reconciliation of a saved/interested/applied record against a feed check. "unknown" — the
 * company's feed couldn't be fetched, or the source isn't checkable — returns the record unchanged,
 * so a provider failure can never mark anything closed. Nothing is ever deleted: an unlisted role
 * keeps its full history and just gains "no_longer_listed". A role that reappears becomes listed again.
 */
export function reconcileListing(record: OpportunityRecord, check: ListingCheck, checkedAt: string): OpportunityRecord {
  if (check === "unknown") return record;
  const listingStatus = check === "listed" ? "listed" : "no_longer_listed";
  return { ...record, listingStatus, listingCheckedAt: checkedAt };
}
