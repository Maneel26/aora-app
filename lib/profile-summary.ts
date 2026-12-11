import { SearchPreferences } from "./profile-types";
import { WorkArrangement } from "./types";

function joinNatural(items: string[], conjunction = "and"): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} ${conjunction} ${items[1]}`;
  return `${items.slice(0, -1).join(", ")} ${conjunction} ${items[items.length - 1]}`;
}

const WORK_WORD: Record<WorkArrangement, string> = { Remote: "remote", Hybrid: "hybrid", Onsite: "on-site" };
const WORK_ORDER: WorkArrangement[] = ["Remote", "Hybrid", "Onsite"];

/** UK salary formatting: 55000 → "£55,000". Storage stays numeric. */
export function formatGbp(amount: number): string {
  return `£${amount.toLocaleString("en-GB")}`;
}

function compactGbp(amount: number): string {
  return amount >= 1000 && amount % 1000 === 0 ? `£${amount / 1000}k` : formatGbp(amount);
}

export interface PreferenceSummary {
  /** e.g. "Product Designer and Senior Product Designer · UK · Remote or hybrid · £55k+ · Sponsorship prioritised" */
  line: string;
  /** e.g. "Interested in Fintech and AI products" — null when there are no themes. */
  interests: string | null;
}

/** "How Aora reads this" — a deterministic, compact mirror of the brief, recomputed live. */
export function generatePreferenceSummary(prefs: SearchPreferences): PreferenceSummary {
  if (prefs.roles.length === 0) return { line: "Add at least one role for Aora to know what to look for.", interests: null };

  const parts = [joinNatural(prefs.roles), "UK"];

  const styles = WORK_ORDER.filter((w) => prefs.workArrangements.includes(w));
  if (styles.length > 0 && styles.length < WORK_ORDER.length) {
    const phrase = joinNatural(styles.map((w) => WORK_WORD[w]), "or");
    parts.push(phrase.charAt(0).toUpperCase() + phrase.slice(1));
  }

  if (!prefs.salary.notImportant && prefs.salary.minimum != null && prefs.salary.minimum > 0) parts.push(`${compactGbp(prefs.salary.minimum)}+`);

  if (prefs.sponsorship.prioritiseOffered) parts.push("Sponsorship prioritised");

  return {
    line: parts.join(" · "),
    interests: prefs.interestedThemes.length > 0 ? `Interested in ${joinNatural(prefs.interestedThemes)}` : null,
  };
}
