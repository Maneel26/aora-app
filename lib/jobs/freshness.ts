/**
 * Deterministic listing freshness (Stage 34) — provider-agnostic, no AI, no manufactured dates.
 *
 *   fresh         present in the latest successful ATS feed, published 0–14 days ago
 *   open          present, published 15–60 days ago — OR the provider gives no reliable date (Lever)
 *   long_running  present, reliable publication date more than 60 days ago (e.g. an evergreen
 *                 hiring pipeline). Verified open — never called "stale". (90 days in Stage 34;
 *                 60 from Stage 35.)
 *   closed        previously known but absent from a successfully fetched feed, OR a reliable
 *                 application deadline has passed. A failed fetch never makes anything closed —
 *                 callers pass `listed: true` for feed items and only ever `false` for an id that a
 *                 successful fetch didn't contain.
 */

export type Freshness = "fresh" | "open" | "long_running" | "closed";

export const FRESH_MAX_DAYS = 14;
export const LONG_RUNNING_AFTER_DAYS = 60;
export const NEW_MAX_DAYS = 7;

const DAY_MS = 86_400_000;

function validTime(value: string | null | undefined): number | null {
  if (!value) return null;
  const t = new Date(value).getTime();
  return Number.isNaN(t) ? null : t;
}

export function daysSincePublished(publishedAt: string | null | undefined, now = Date.now()): number | null {
  const t = validTime(publishedAt);
  return t == null ? null : Math.max(0, Math.floor((now - t) / DAY_MS));
}

export interface FreshnessInput {
  publishedAt: string | null | undefined;
  applicationDeadline?: string | null;
  /** Present in the most recent SUCCESSFUL fetch of its board. */
  listed: boolean;
}

export function freshnessOf({ publishedAt, applicationDeadline, listed }: FreshnessInput, now = Date.now()): Freshness {
  if (!listed) return "closed";
  const deadline = validTime(applicationDeadline);
  if (deadline != null && deadline < now) return "closed";
  const days = daysSincePublished(publishedAt, now);
  if (days == null) return "open";
  if (days <= FRESH_MAX_DAYS) return "fresh";
  if (days <= LONG_RUNNING_AFTER_DAYS) return "open";
  return "long_running";
}

/** "New" = a reliable publication date within the last 7 days. No date → never New. */
export function isNewThisWeek(publishedAt: string | null | undefined, now = Date.now()): boolean {
  const days = daysSincePublished(publishedAt, now);
  return days != null && days <= NEW_MAX_DAYS;
}
