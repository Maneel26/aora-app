import { Opportunity } from "./types";

const CURRENCY_SYMBOL: Record<string, string> = { GBP: "£", EUR: "€", USD: "$" };

function formatAmount(amount: number, currency: string | null): string {
  const symbol = currency ? (CURRENCY_SYMBOL[currency] ?? `${currency} `) : "";
  return `${symbol}${amount.toLocaleString("en-GB")}`;
}

/** Returns null rather than a placeholder string when there's nothing to show. */
export function formatSalary(opportunity: Pick<Opportunity, "salaryMin" | "salaryMax" | "currency" | "salaryIsEstimate">): string | null {
  const { salaryMin, salaryMax, currency, salaryIsEstimate } = opportunity;
  if (salaryMin == null && salaryMax == null) return null;

  let range: string;
  if (salaryMin != null && salaryMax != null && salaryMin !== salaryMax) {
    range = `${formatAmount(salaryMin, currency)} – ${formatAmount(salaryMax, currency)}`;
  } else {
    range = formatAmount(salaryMin ?? salaryMax!, currency);
  }

  return salaryIsEstimate ? `${range} (estimated)` : range;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "12 Sep", or "4 Apr 2025" outside the current year. Hand-formatted so September is never "Sept". */
export function formatDayMonth(iso: string | null, now = Date.now()): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const base = `${date.getDate()} ${MONTHS[date.getMonth()]}`;
  return date.getFullYear() === new Date(now).getFullYear() ? base : `${base} ${date.getFullYear()}`;
}

/**
 * Posted dates, never hiding a year that matters: "Today", "Yesterday", "4 days ago", "12 Aug",
 * and "4 Apr 2025" for any date outside the current year — so an old listing can't read as recent.
 */
export function formatPostedShort(createdAt: string | null, now = Date.now()): string | null {
  if (!createdAt) return null;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;
  const days = Math.floor((now - date.getTime()) / 86_400_000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 14) return `${days} days ago`;
  return formatDayMonth(createdAt, now);
}

/** "Apr 2025" — for "Still open · Posted Apr 2025" on long-running listings. */
export function formatPostedMonthYear(createdAt: string | null): string | null {
  if (!createdAt) return null;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;
  return `${MONTHS[date.getMonth()]} ${date.getFullYear()}`;
}

export function sourceLabel(source: string): string {
  return source.charAt(0).toUpperCase() + source.slice(1);
}

/** "Checked 3m ago" — when the job boards were last fetched successfully (`fetchedAt` is server-captured). */
export function formatCheckedAt(fetchedAt: number): string {
  const minutes = Math.floor((Date.now() - fetchedAt) / (1000 * 60));
  if (minutes < 1) return "Checked just now";
  if (minutes < 60) return `Checked ${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `Checked ${hours}h ago`;
  return `Checked ${Math.floor(hours / 24)}d ago`;
}

function compactAmount(amount: number): string {
  if (amount >= 1000) {
    const k = amount / 1000;
    // Whole thousands when within 50 of one (Adzuna estimates like 55,985 → "56k"); else one decimal.
    return `${Math.abs(k - Math.round(k)) < 0.05 ? Math.round(k) : k.toFixed(1)}k`;
  }
  return String(amount);
}

/**
 * Table-width salary: "€60k – 80k", "£85k", "£55k est." — same stated numbers as formatSalary,
 * just shortened. Null when no salary was stated (the caller shows a dash, never a guess).
 */
export function formatSalaryCompact(opportunity: Pick<Opportunity, "salaryMin" | "salaryMax" | "currency" | "salaryIsEstimate">): string | null {
  const { salaryMin, salaryMax, currency, salaryIsEstimate } = opportunity;
  if (salaryMin == null && salaryMax == null) return null;
  const symbol = currency ? (CURRENCY_SYMBOL[currency] ?? `${currency} `) : "";
  const range =
    salaryMin != null && salaryMax != null && salaryMin !== salaryMax
      ? `${symbol}${compactAmount(salaryMin)} – ${compactAmount(salaryMax)}`
      : `${symbol}${compactAmount(salaryMin ?? salaryMax!)}`;
  return salaryIsEstimate ? `${range} est.` : range;
}

