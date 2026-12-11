import { WorkArrangement } from "./types";

/**
 * Aora V1 Search Brief (Stage 32 simplification). UK-only is a product-level constraint, so there
 * is no location field; salary is GBP by definition; sponsorship is one preference.
 */

export interface SponsorshipPreferences {
  /**
   * Ranking only. ON: roles whose listing explicitly offers UK sponsorship rank above the rest.
   * OFF: sponsorship doesn't affect ranking. Either way, roles that explicitly rule out UK
   * sponsorship are hidden, and roles that don't mention it stay visible (silence ≠ unavailable).
   */
  prioritiseOffered: boolean;
}

export interface SalaryPreferences {
  /** Annual GBP. A preference only — never used to exclude a role. */
  minimum: number | null;
  notImportant: boolean;
}

export interface SearchPreferences {
  /** Query-defining: ATS titles are matched against these. */
  roles: string[];
  /** Preferred work styles — a preference, never an automatic exclusion. */
  workArrangements: WorkArrangement[];
  salary: SalaryPreferences;
  sponsorship: SponsorshipPreferences;
  /** Soft signals that make an opportunity more interesting — not filters. */
  interestedThemes: string[];
}
