export type WorkArrangement = "Remote" | "Hybrid" | "Onsite";

export type SponsorshipStatus = "confirmed" | "unavailable" | "not_stated";

export type DescriptionType = "full" | "snippet";

/**
 * Aora's normalized opportunity — the only shape the rest of the app should know about.
 * Every field a provider might not supply is nullable rather than guessed at or defaulted
 * to something that looks complete. This is data Aora retrieved, not data Aora inferred.
 */
export interface Opportunity {
  /** Aora-internal id, namespaced by provider: `${source}:${sourceJobId}`. */
  id: string;
  /** Which provider this came from, e.g. "adzuna". */
  source: string;
  /** The provider's own id for this listing. */
  sourceJobId: string;

  title: string;
  company: string | null;
  /** The provider's own human-readable label, shown as-is — never used for filtering. Its format
      is inconsistent (sometimes "City, Country", sometimes "City, County" with no country at all,
      sometimes just the country) — see locationCountryCode/locationLocality below for the fields
      filtering actually operates on. */
  location: string | null;
  /** The country this listing was actually retrieved under — known with certainty from which
      country-scoped provider endpoint returned it (Adzuna's search is scoped by country in the
      request itself), never parsed or inferred from `location`'s display text. */
  locationCountryCode: string | null;
  /** The narrowest place name the provider's own geographic hierarchy gives us (e.g. "London"),
      when it's more specific than the country itself. Null when the provider only knew the
      country — never guessed from `location`'s display text. */
  locationLocality: string | null;

  description: string | null;
  /** Whether `description` is the full posting or a truncated snippet — matters once AI reads it. */
  descriptionType: DescriptionType | null;

  salaryMin: number | null;
  salaryMax: number | null;
  currency: string | null;
  /** True when a provider estimated the salary rather than the listing stating it. */
  salaryIsEstimate: boolean;

  /** Never inferred from location/description text — only set when a provider states it structurally. */
  workArrangement: WorkArrangement | null;

  createdAt: string | null;
  originalUrl: string | null;
  /** The employer's or ATS's own application page, exactly as the provider states it — null when
      the provider has none. Adzuna's redirect_url is a listing link through Adzuna, not an
      application destination, so it never populates this. */
  applicationUrl: string | null;
  /** Employer-set closing date, only when the provider supplies one (Greenhouse, rarely). Never inferred. */
  applicationDeadline?: string | null;

  /** Defaults to "not_stated" whenever a provider has no structured sponsorship field — never guessed. */
  sponsorshipStatus: SponsorshipStatus;
  /** The listing's own sentence behind a "confirmed"/"unavailable" status (Stage 32, ATS full
      descriptions only). Optional/absent for older records and for "not_stated". */
  sponsorshipEvidence?: string | null;
}
