import { SearchPreferences, SalaryPreferences, SponsorshipPreferences } from "@/lib/profile-types";
import { WorkArrangement } from "@/lib/types";
import { initialPreferences } from "@/lib/profile-data";

const STORAGE_KEY = "aora:search-preferences:v1";

/**
 * The one place that knows how SearchPreferences is actually persisted. Everything else — the
 * hook, the Search Brief UI, discovery — goes through this module (or the hook below), never
 * `localStorage` directly, so swapping this for a real backend later touches one file, not every
 * caller. localStorage is the right choice for a personal/local prototype with no auth: it's
 * already durable across refresh/navigation and needs no new infrastructure.
 */

function isStringArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((item) => typeof item === "string");
}

function isWorkArrangementArray(v: unknown): v is WorkArrangement[] {
  const valid = new Set<WorkArrangement>(["Remote", "Hybrid", "Onsite"]);
  return Array.isArray(v) && v.every((item) => typeof item === "string" && valid.has(item as WorkArrangement));
}

/** Field-by-field, never a blind spread — one malformed nested field falls back to that field's
    own default instead of poisoning the whole object or throwing. Briefs saved before the Stage 32
    simplification still load: fields that no longer exist (locations, currency, strict minimum,
    the three sponsorship checkboxes, "less of" themes, work authorisation text) are simply dropped. */
function sanitizeSalary(v: unknown): SalaryPreferences {
  const fallback = initialPreferences.salary;
  if (!v || typeof v !== "object") return fallback;
  const s = v as Partial<SalaryPreferences>;
  return {
    minimum: typeof s.minimum === "number" || s.minimum === null ? s.minimum : fallback.minimum,
    notImportant: typeof s.notImportant === "boolean" ? s.notImportant : fallback.notImportant,
  };
}

function sanitizeSponsorship(v: unknown): SponsorshipPreferences {
  const fallback = initialPreferences.sponsorship;
  if (!v || typeof v !== "object") return fallback;
  const s = v as Partial<SponsorshipPreferences> & { prioritizeMentioned?: unknown };
  if (typeof s.prioritiseOffered === "boolean") return { prioritiseOffered: s.prioritiseOffered };
  // Pre-Stage-32 briefs: the old "Prioritise roles that mention sponsorship" carries over.
  if (typeof s.prioritizeMentioned === "boolean") return { prioritiseOffered: s.prioritizeMentioned };
  return fallback;
}

/** Never throws — any shape of bad input (wrong type, missing fields, old schema version, `null`, garbage JSON already parsed) resolves to a safe, fully-typed SearchPreferences. */
export function sanitizePreferences(v: unknown): SearchPreferences {
  if (!v || typeof v !== "object") return initialPreferences;
  const p = v as Partial<SearchPreferences>;
  return {
    roles: isStringArray(p.roles) ? p.roles : initialPreferences.roles,
    workArrangements: isWorkArrangementArray(p.workArrangements) ? p.workArrangements : initialPreferences.workArrangements,
    salary: sanitizeSalary(p.salary),
    sponsorship: sanitizeSponsorship(p.sponsorship),
    interestedThemes: isStringArray(p.interestedThemes) ? p.interestedThemes : initialPreferences.interestedThemes,
  };
}

/** SSR-safe: returns defaults on the server (no `window`) and lets the hook correct it client-side. */
export function readPreferences(): SearchPreferences {
  if (typeof window === "undefined") return initialPreferences;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return initialPreferences;
    return sanitizePreferences(JSON.parse(raw));
  } catch {
    // Corrupted JSON, or localStorage unavailable (private browsing, quota) — never throw, always
    // fall back to a fully-usable default rather than a broken page.
    return initialPreferences;
  }
}

export function writePreferences(preferences: SearchPreferences): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // Quota exceeded or storage disabled — the in-memory React state (the hook's caller) still
    // reflects the edit for this session; it just won't survive a refresh. Not worth surfacing an
    // error for a personal local prototype.
  }
}

/** Removes the stored brief (Settings → Reset local data); the next read returns the defaults. Returns false if storage refused. */
export function clearPreferences(): boolean {
  if (typeof window === "undefined") return false;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}
