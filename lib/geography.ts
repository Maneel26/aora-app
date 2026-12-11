/**
 * The one canonical country registry — code ↔ name — shared by Search Brief → provider query
 * mapping (lib/discovery/location-mapping.ts) and the Opportunities toolbar's country filter
 * (components/opportunities/filters.ts), so there's exactly one place that knows the mapping
 * instead of two lists that can drift apart.
 *
 * This is deliberately a country registry, not a geography database — it names countries and
 * their common aliases (UK/GB/Great Britain → the same country), never sub-national regions.
 * England/Scotland/Wales/Northern Ireland are real places but not countries Adzuna scopes search
 * by, and are intentionally absent here rather than folded in as aliases for "United Kingdom" —
 * conflating a country with its constituent nations is exactly the kind of geographic sloppiness
 * this module exists to avoid.
 *
 * The code list mirrors adzuna.ts's own CURRENCY_BY_COUNTRY map — those are the countries this
 * codebase already has currency handling for, the closest thing to a verified "Adzuna supports
 * this" list available without re-checking their live docs.
 */

export interface CountryInfo {
  code: string;
  name: string;
}

export const COUNTRIES: CountryInfo[] = [
  { code: "gb", name: "United Kingdom" },
  { code: "de", name: "Germany" },
  { code: "fr", name: "France" },
  { code: "nl", name: "Netherlands" },
  { code: "it", name: "Italy" },
  { code: "at", name: "Austria" },
  { code: "us", name: "United States" },
  { code: "ca", name: "Canada" },
  { code: "au", name: "Australia" },
  { code: "in", name: "India" },
  { code: "br", name: "Brazil" },
  { code: "pl", name: "Poland" },
  { code: "za", name: "South Africa" },
  { code: "sg", name: "Singapore" },
  { code: "mx", name: "Mexico" },
];

const COUNTRY_NAME_BY_CODE: Record<string, string> = Object.fromEntries(COUNTRIES.map((c) => [c.code, c.name]));

// Names/abbreviations that legitimately refer to the same country but aren't its canonical name —
// case-insensitive lookup keys. Kept short and specific; not a general fuzzy-matcher.
const ALIAS_TO_CODE: Record<string, string> = {
  uk: "gb",
  gb: "gb",
  "great britain": "gb",
  usa: "us",
  us: "us",
};

/** Resolves a Search Brief location string (or any free-text country name) to an Adzuna country
    code, or null when it isn't a recognised country at all (e.g. "Remote Europe" — a region/
    preference, never a country, and never guessed at). */
export function countryCodeFromName(name: string): string | null {
  const key = name.trim().toLowerCase();
  if (ALIAS_TO_CODE[key]) return ALIAS_TO_CODE[key];
  const match = COUNTRIES.find((c) => c.name.toLowerCase() === key);
  return match ? match.code : null;
}

/** The reverse direction, for display — falls back to the upper-cased code itself for a country
    code this registry doesn't recognise, rather than showing nothing. */
export function countryNameFromCode(code: string): string {
  return COUNTRY_NAME_BY_CODE[code] ?? code.toUpperCase();
}
