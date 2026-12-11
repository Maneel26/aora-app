import { countryCodeFromName } from "@/lib/geography";

/**
 * Maps Search Brief location strings to Adzuna country codes, via the shared country registry
 * (lib/geography.ts) — so `SearchPreferences` itself stays provider-agnostic (it stores plain
 * location names, never Adzuna's codes) while country resolution lives in exactly one place.
 *
 * Adzuna's search endpoint is scoped by a REQUIRED country code in the URL path
 * (`/v1/api/jobs/{country}/search/...`) — there is no cross-country or "remote across a region"
 * query it supports. A location that doesn't resolve to one of its real country codes is reported
 * as unsupported, never silently substituted for a country that IS supported (see
 * discover-opportunities.ts) and never fabricated.
 */

export interface LocationMappingResult {
  /** Deduplicated Adzuna country codes to actually query. */
  countries: string[];
  /** Original location strings that don't map to a real, queryable Adzuna country — e.g. "Remote
      Europe", which isn't a country at all. Never queried, never reinterpreted as a nearby country. */
  unsupported: string[];
}

export function mapLocationsToCountries(locations: string[]): LocationMappingResult {
  const countries = new Set<string>();
  const unsupported: string[] = [];

  for (const location of locations) {
    const code = countryCodeFromName(location);
    if (code) {
      countries.add(code);
    } else {
      unsupported.push(location);
    }
  }

  return { countries: [...countries], unsupported };
}
