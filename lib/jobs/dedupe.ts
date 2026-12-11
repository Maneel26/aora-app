import { Opportunity } from "@/lib/types";

/**
 * Removes Adzuna listings that are clearly the same opportunity as one Aora already has from a
 * company's own ATS board — the ATS copy wins because it carries the full description and a real
 * application destination (Adzuna gives a 500-character snippet and a link through Adzuna).
 *
 * Deterministic and conservative, no AI, no fuzzy scoring. An Adzuna listing is dropped only when
 * an ATS listing has the same company, the same title, and the same country, after light
 * normalisation (case, punctuation, whitespace, legal suffixes like "Ltd"). Why that's safe: an
 * ATS board is that company's complete set of published jobs, so if the board has a UK role with
 * exactly this title, the Adzuna copy is one of the jobs Aora already shows — even when the company
 * has several identically-titled roles. Anything less certain (a reworded title, a different
 * company spelling) is kept as a separate listing: a visible duplicate is a smaller harm than a
 * wrongly-hidden job.
 *
 * Only ever removes Adzuna listings, only in favour of ATS listings — never touches ATS-vs-ATS or
 * Adzuna-vs-Adzuna pairs.
 */

const ATS_SOURCES = new Set(["greenhouse", "ashby", "lever"]);
const LEGAL_SUFFIXES = /\b(ltd|limited|plc|inc|llc|llp|gmbh)\b/g;

export function normalizeCompany(company: string | null): string | null {
  if (!company) return null;
  const normalized = company.toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(LEGAL_SUFFIXES, " ").replace(/\s+/g, " ").trim();
  return normalized.length > 0 ? normalized : null;
}

export function normalizeTitle(title: string): string {
  return title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function matchKey(o: Opportunity): string | null {
  const company = normalizeCompany(o.company);
  if (!company || !o.locationCountryCode) return null;
  return `${company}|${normalizeTitle(o.title)}|${o.locationCountryCode}`;
}

export interface DedupeResult {
  opportunities: Opportunity[];
  /** Each dropped Adzuna id, with the ATS listing it was replaced by — kept for validation/diagnostics. */
  replaced: { adzunaId: string; atsId: string }[];
}

export function preferAtsOverAdzuna(opportunities: Opportunity[]): DedupeResult {
  const atsByKey = new Map<string, string>();
  for (const o of opportunities) {
    if (!ATS_SOURCES.has(o.source)) continue;
    const key = matchKey(o);
    if (key && !atsByKey.has(key)) atsByKey.set(key, o.id);
  }

  const replaced: DedupeResult["replaced"] = [];
  const kept = opportunities.filter((o) => {
    if (o.source !== "adzuna") return true;
    const key = matchKey(o);
    const atsId = key ? atsByKey.get(key) : undefined;
    if (!atsId) return true;
    replaced.push({ adzunaId: o.id, atsId });
    return false;
  });

  return { opportunities: kept, replaced };
}
