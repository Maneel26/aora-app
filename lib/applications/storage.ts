import { OpportunityIntelligencePayload } from "@/lib/opportunity-intelligence/types";
import { OpportunityRecord, OpportunityRecords, OpportunitySnapshot, PreparationAnswer, PreparationContent, emptyPreparation } from "./types";

const STORAGE_KEY = "aora:opportunity-records:v1";
export const RECORDS_CHANGED_EVENT = "aora:records-changed";

/**
 * The one place that knows how Applications state is actually persisted — same reasoning as
 * lib/search-preferences/storage.ts: everything else goes through this module (or the hook), never
 * `localStorage` directly. localStorage is durable across refresh/navigation with no new
 * infrastructure, which is exactly what a "disappears on refresh" application pipeline needs.
 *
 * A record is only ever stored for an opportunity the user has actually acted on (saved it, or
 * moved it into interested/applied) — see storage's own upsert/prune logic in the hook. Nothing
 * here writes a "none, not saved" placeholder record.
 */

function isNonEmptyString(v: unknown): v is string {
  return typeof v === "string" && v.length > 0;
}

function sanitizeSnapshot(v: unknown, fallbackId: string): OpportunitySnapshot | null {
  if (!v || typeof v !== "object") return null;
  const s = v as Partial<OpportunitySnapshot>;
  if (!isNonEmptyString(s.title) || !isNonEmptyString(s.source)) return null;
  return {
    // The record's own storage key is the authoritative id — a corrupted/missing `id` field inside
    // the snapshot itself still recovers cleanly rather than dropping the whole record.
    id: isNonEmptyString(s.id) ? s.id : fallbackId,
    title: s.title,
    company: typeof s.company === "string" ? s.company : null,
    location: typeof s.location === "string" ? s.location : null,
    source: s.source,
    salaryMin: typeof s.salaryMin === "number" ? s.salaryMin : null,
    salaryMax: typeof s.salaryMax === "number" ? s.salaryMax : null,
    currency: typeof s.currency === "string" ? s.currency : null,
    salaryIsEstimate: typeof s.salaryIsEstimate === "boolean" ? s.salaryIsEstimate : false,
    originalUrl: typeof s.originalUrl === "string" ? s.originalUrl : null,
    applicationUrl: typeof s.applicationUrl === "string" ? s.applicationUrl : null,
    createdAt: typeof s.createdAt === "string" ? s.createdAt : null,
    description: typeof s.description === "string" ? s.description : null,
    descriptionType: s.descriptionType === "full" || s.descriptionType === "snippet" ? s.descriptionType : null,
  };
}

function sanitizeAnswers(v: unknown): PreparationAnswer[] {
  if (!Array.isArray(v)) return [];
  const out: PreparationAnswer[] = [];
  for (const item of v) {
    if (item && typeof item === "object" && isNonEmptyString((item as Partial<PreparationAnswer>).question) && typeof (item as Partial<PreparationAnswer>).answer === "string") {
      out.push({ question: (item as PreparationAnswer).question, answer: (item as PreparationAnswer).answer });
    }
  }
  return out;
}

function sanitizePreparation(v: unknown): PreparationContent {
  const fallback = emptyPreparation();
  if (!v || typeof v !== "object") return fallback;
  const p = v as Partial<PreparationContent>;
  return {
    cvNotes: typeof p.cvNotes === "string" ? p.cvNotes : fallback.cvNotes,
    answers: sanitizeAnswers(p.answers),
    interviewNotes: typeof p.interviewNotes === "string" ? p.interviewNotes : fallback.interviewNotes,
  };
}

// Deliberately permissive — this is a passthrough cache of a payload Aora already validated when
// it was first produced (lib/opportunity-intelligence/build-payload.ts). Re-validating its full
// shape here would duplicate that logic; a malformed stored payload just fails a `status` check
// below and is treated as "no intelligence captured yet", never trusted blindly for content.
function sanitizeIntelligence(v: unknown): OpportunityIntelligencePayload | null {
  if (!v || typeof v !== "object") return null;
  const status = (v as { status?: unknown }).status;
  if (status !== "available" && status !== "unavailable") return null;
  return v as OpportunityIntelligencePayload;
}

function sanitizeRecord(v: unknown, id: string): OpportunityRecord | null {
  if (!v || typeof v !== "object") return null;
  const r = v as Partial<OpportunityRecord>;
  const opportunity = sanitizeSnapshot(r.opportunity, id);
  if (!opportunity) return null;

  const status: OpportunityRecord["status"] = r.status === "interested" || r.status === "applied" ? r.status : "none";
  const saved = typeof r.saved === "boolean" ? r.saved : false;

  // A record with nothing active in it is meaningless — never resurrect a "none, not saved" row
  // from stale/corrupted data.
  if (!saved && status === "none") return null;

  return {
    opportunity,
    saved,
    status,
    interestedAt: typeof r.interestedAt === "string" ? r.interestedAt : null,
    // Absent on every record saved before this field existed — defaults to "never opened".
    applicationOpenedAt: typeof r.applicationOpenedAt === "string" ? r.applicationOpenedAt : null,
    appliedAt: typeof r.appliedAt === "string" ? r.appliedAt : null,
    intelligence: sanitizeIntelligence(r.intelligence),
    preparation: sanitizePreparation(r.preparation),
    // Absent on records saved before Stage 34 — "not checked yet".
    listingStatus: r.listingStatus === "listed" || r.listingStatus === "no_longer_listed" ? r.listingStatus : null,
    listingCheckedAt: typeof r.listingCheckedAt === "string" ? r.listingCheckedAt : null,
  };
}

/** Never throws — any shape of bad input resolves to an empty, fully-typed record set. */
export function sanitizeRecords(v: unknown): OpportunityRecords {
  if (!v || typeof v !== "object") return {};
  const out: OpportunityRecords = {};
  for (const [id, raw] of Object.entries(v as Record<string, unknown>)) {
    const record = sanitizeRecord(raw, id);
    if (record) out[id] = record;
  }
  return out;
}

/** SSR-safe: returns an empty set on the server and lets the hook correct it client-side. */
export function readRecords(): OpportunityRecords {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return sanitizeRecords(JSON.parse(raw));
  } catch {
    return {};
  }
}

export function writeRecords(records: OpportunityRecords): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
    // Presentation-only signal so read-only views elsewhere in the shell (the sidebar's
    // Applications count) can re-read. Deferred: this runs inside a state updater.
    setTimeout(() => window.dispatchEvent(new Event(RECORDS_CHANGED_EVENT)), 0);
  } catch {
    // Quota exceeded or storage disabled — in-memory state still reflects the edit for this
    // session; not worth surfacing an error for a personal local prototype.
  }
}

/** Removes every stored record (Settings → Reset local data). Returns false if storage refused. */
export function clearRecords(): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(RECORDS_CHANGED_EVENT));
    return true;
  } catch {
    return false;
  }
}
