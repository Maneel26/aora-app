import { OpportunityIntelligencePayload } from "@/lib/opportunity-intelligence/types";

/**
 * "none" is never actually persisted (see storage.ts) — it exists so callers can ask "what's the
 * status of this opportunity" for one that has no record at all, without a separate has-a-record
 * check first.
 */
export type ApplicationStatus = "none" | "interested" | "applied";

/**
 * The minimum snapshot needed to identify and display an opportunity in Applications once it may
 * no longer exist in the live discovery feed (a Search Brief change, Adzuna no longer returning
 * it, the listing aging out). Deliberately NOT the full Opportunity — no raw description text, no
 * enrichment source. Display-only fields, the same ones OpportunityCard already renders.
 */
export interface OpportunitySnapshot {
  id: string;
  title: string;
  company: string | null;
  location: string | null;
  source: string;
  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
  salaryIsEstimate: boolean;
  originalUrl: string | null;
  /** The employer's or ATS's own application page (Opportunity.applicationUrl) — null for sources
      that don't provide one (Adzuna) and for records saved before this field existed. */
  applicationUrl: string | null;
  /** The listing's own posted date, for display — distinct from interestedAt/appliedAt below. */
  createdAt: string | null;
  /**
   * Kept (not just display fields) so the Application Workspace can recover intelligence through
   * the existing, unmodified /api/opportunities/intelligence endpoint if it was never captured at
   * the moment the user marked Interested — e.g. they navigated to the workspace before the
   * drawer's in-flight analysis resolved. This is not a second analysis system: it's the same
   * production endpoint, and its own server-side cache means this is usually an instant cache hit,
   * not a fresh OpenAI call, whenever the original request already completed server-side.
   */
  description: string | null;
  descriptionType: "full" | "snippet" | null;
}

export interface PreparationAnswer {
  question: string;
  answer: string;
}

/** User-entered or Aora-drafted-then-user-edited preparation content. Never auto-generated content the user hasn't seen. */
export interface PreparationContent {
  /** Free-text notes on which experience to lead with for this application's CV. */
  cvNotes: string | null;
  answers: PreparationAnswer[];
  interviewNotes: string | null;
}

export function emptyPreparation(): PreparationContent {
  return { cvNotes: null, answers: [], interviewNotes: null };
}

/**
 * The intelligence payload captured at the moment it was last available for this opportunity —
 * never re-requested by the Applications workspace. Reusing exactly what the drawer already
 * fetched (Analyzer V3 + Matcher V2, unmodified) is the whole point: the workspace must not ask
 * the AI to analyse the job or match evidence again.
 */
export interface OpportunityRecord {
  opportunity: OpportunitySnapshot;
  saved: boolean;
  status: ApplicationStatus;
  interestedAt: string | null;
  /**
   * When the user last opened the external application from the workspace ("Continue to
   * application"). A fact Aora observed, not a status: opening an application never marks it
   * applied — only the user's explicit confirmation does. Interested + a timestamp here is what
   * the UI shows as "Application opened".
   */
  applicationOpenedAt: string | null;
  appliedAt: string | null;
  intelligence: OpportunityIntelligencePayload | null;
  preparation: PreparationContent;
  /**
   * Stage 34 revalidation, from the provider's own feed: "listed" when the role was present in the
   * most recent successful fetch of its board, "no_longer_listed" when a successful fetch didn't
   * contain it (or its deadline passed). null = never checked, or not checkable (e.g. Adzuna). A
   * failed fetch never changes it. The record itself is never deleted for being unlisted.
   */
  listingStatus: "listed" | "no_longer_listed" | null;
  listingCheckedAt: string | null;
}

export type OpportunityRecords = Record<string, OpportunityRecord>;
