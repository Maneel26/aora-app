/**
 * Deterministic role-title matching (Stage 35) — shared by the ATS adapters (which titles to fetch)
 * and the feed (exact vs adjacent ordering). Pure; no AI.
 *
 * A title matches a Search Brief role when it contains all of the role's words ("Product Designer"
 * matches "Lead Product Designer, Growth"), EXCEPT:
 *  - career-stage titles (intern, internship, graduate, new grad, junior, apprentice(ship),
 *    placement) — excluded unless the requested role itself names that stage;
 *  - leadership families (head, director, VP / vice president) — excluded unless requested.
 * Lead / Staff / Principal stay discoverable as upward-adjacent seniority.
 */

export type TitleMatchKind = "exact" | "adjacent";

function words(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

// Each stage family: any of its terms in the title excludes it, unless the requested role names the family.
const CAREER_STAGES: { terms: string[]; phrases?: string[][] }[] = [
  { terms: ["intern", "interns", "internship", "internships"] },
  { terms: ["graduate", "graduates", "grad"], phrases: [["new", "grad"]] },
  { terms: ["junior", "jr"] },
  { terms: ["apprentice", "apprentices", "apprenticeship"] },
  { terms: ["placement", "placements"] },
];

const LEADERSHIP: { terms: string[]; phrases?: string[][] }[] = [
  { terms: ["head"] },
  { terms: ["director"] },
  { terms: ["vp"], phrases: [["vice", "president"]] },
];

// Seniority words a title may carry beyond the requested role — upward-adjacent, still shown.
const ADJACENT_SENIORITY = new Set(["senior", "sr", "lead", "staff", "principal"]);

function hasFamily(tokens: string[], family: { terms: string[]; phrases?: string[][] }): boolean {
  if (tokens.some((t) => family.terms.includes(t))) return true;
  return (family.phrases ?? []).some((phrase) => tokens.some((_, i) => phrase.every((w, j) => tokens[i + j] === w)));
}

/** How a title matches one requested role: exact, adjacent seniority, or not at all. */
function matchOne(titleTokens: string[], role: string): TitleMatchKind | null {
  const roleTokens = words(role);
  if (roleTokens.length === 0) return null;
  const titleSet = new Set(titleTokens);
  if (!roleTokens.every((w) => titleSet.has(w))) return null;
  for (const family of [...CAREER_STAGES, ...LEADERSHIP]) {
    if (hasFamily(titleTokens, family) && !hasFamily(roleTokens, family)) return null;
  }
  const roleSet = new Set(roleTokens);
  // "Member of (Technical/Product) Staff" is a title style, not a seniority level.
  const memberOfStaff = titleTokens.includes("member") && titleTokens.includes("staff");
  const extraSeniority = titleTokens.some((t) => ADJACENT_SENIORITY.has(t) && !roleSet.has(t) && !(t === "staff" && memberOfStaff));
  return extraSeniority ? "adjacent" : "exact";
}

/** Best match across the brief's roles — exact beats adjacent; null when no role matches. */
export function titleMatchKind(title: string, roles: string[]): TitleMatchKind | null {
  const titleTokens = words(title);
  let best: TitleMatchKind | null = null;
  for (const role of roles) {
    const kind = matchOne(titleTokens, role);
    if (kind === "exact") return "exact";
    if (kind === "adjacent") best = "adjacent";
  }
  return best;
}

export function titleMatchesKeywords(title: string, roles: string[]): boolean {
  return titleMatchKind(title, roles) !== null;
}
