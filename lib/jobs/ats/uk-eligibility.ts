/**
 * Deterministic UK-eligibility check for ATS listings (UK V1). Reads ONLY the employer's own
 * location fields — structured country codes/names and location labels — never the description
 * text, and never vague wording: a job listed only as "Remote", "Europe" or "EMEA" is excluded,
 * because nothing in its location data explicitly says a UK-based applicant can take it. A
 * Europe/EMEA job IS included when one of its listed locations names the UK (e.g. n8n listing
 * "United Kingdom" among 20+ European countries), because then eligibility is explicit.
 *
 * Deliberately conservative in the other direction too: a UK city name alongside a non-UK
 * country/state marker ("Cambridge, MA", "London, Ontario", "Birmingham, Alabama") does not count.
 */

// Explicit UK country terms. "England" is excluded when it's part of "New England" (US region).
const UK_COUNTRY_PATTERN = /\b(united kingdom|u\.k\.|uk|great britain|britain|(?<!new )england|scotland|wales|northern ireland)\b/i;

// UK cities we recognise in a location label. Not a geography database — just enough to cover how
// employers actually label UK roles. A city alone only counts if nothing non-UK sits beside it.
const UK_CITIES = [
  "London",
  "Manchester",
  "Birmingham",
  "Edinburgh",
  "Glasgow",
  "Bristol",
  "Leeds",
  "Cardiff",
  "Belfast",
  "Cambridge",
  "Oxford",
  "Liverpool",
  "Newcastle",
  "Sheffield",
  "Nottingham",
  "Brighton",
  "Reading",
  "Bath",
  "Aberdeen",
  "Dundee",
  "Southampton",
  "Leicester",
  "Coventry",
  "York",
  "Milton Keynes",
  "Swindon",
  "Exeter",
  "Norwich",
];
const UK_CITY_ALTERNATION = `\\b(${UK_CITIES.join("|")})\\b`;
const UK_CITY_TEST = new RegExp(UK_CITY_ALTERNATION, "i");
const UK_CITY_ALL = new RegExp(UK_CITY_ALTERNATION, "gi");

// Signals that a location string is about somewhere else, even if it contains a UK city name.
// ", XX" catches US/Canadian state/province codes ("Cambridge, MA"); explicit UK terms are checked
// first, so ", UK" never reaches this.
// "new york" is listed because "York" is a UK city.
const NON_UK_PLACE_PATTERN =
  /\b(usa|u\.s\.|united states|new york|canada|ontario|australia|new zealand|alabama|massachusetts|new hampshire|connecticut|kentucky|tennessee|pennsylvania|new jersey|texas)\b/i;
// Case-sensitive on purpose: an upper-case two-letter code after a comma ("Cambridge, MA").
const STATE_CODE_PATTERN = /,\s*[A-Z]{2}\b/;

/** ISO-style country values a provider may put in a structured country field. */
const UK_COUNTRY_CODES = new Set(["gb", "gbr", "uk"]);

export interface UkEligibility {
  eligible: boolean;
  /** The single UK city named, when exactly one distinct city is — null for "United Kingdom", "Remote (UK)" or multi-city listings, never guessed. */
  locality: string | null;
}

function isUkLocationString(value: string): boolean {
  if (UK_COUNTRY_PATTERN.test(value)) return true;
  if (UK_CITY_TEST.test(value)) return !NON_UK_PLACE_PATTERN.test(value) && !STATE_CODE_PATTERN.test(value);
  return false;
}

function canonicalCity(match: string): string {
  return UK_CITIES.find((c) => c.toLowerCase() === match.toLowerCase()) ?? match;
}

/**
 * @param locationLabels  free-text location labels exactly as the employer wrote them
 * @param countryValues   structured country fields (codes like "GB" or names like "United Kingdom")
 */
export function assessUkEligibility(locationLabels: (string | null | undefined)[], countryValues: (string | null | undefined)[] = []): UkEligibility {
  const labels = locationLabels.filter((l): l is string => typeof l === "string" && l.trim().length > 0);
  const countries = countryValues.filter((c): c is string => typeof c === "string" && c.trim().length > 0);

  const ukLabels = labels.filter(isUkLocationString);
  const ukByCountryField = countries.some((c) => UK_COUNTRY_CODES.has(c.trim().toLowerCase()) || UK_COUNTRY_PATTERN.test(c));

  if (ukLabels.length === 0 && !ukByCountryField) return { eligible: false, locality: null };

  const cities = new Set<string>();
  for (const label of ukLabels) {
    for (const match of label.matchAll(UK_CITY_ALL)) cities.add(canonicalCity(match[0]));
  }

  return { eligible: true, locality: cities.size === 1 ? [...cities][0] : null };
}
