import { Opportunity } from "@/lib/types";
import { JobProvider, JobSearchQuery } from "./types";
import { greenhouseProvider } from "./providers/greenhouse";
import { ashbyProvider } from "./providers/ashby";
import { leverProvider } from "./providers/lever";
import { workableProvider } from "./providers/workable";
import { preferAtsOverAdzuna } from "./dedupe";
import { readSponsorship } from "./sponsorship";

/**
 * Every ACTIVE source. Adding a provider means writing an adapter that implements JobProvider and
 * listing it here — nothing else in Aora needs to change.
 *
 * Aora V1 (Stage 32) is UK-only, direct-ATS-only: Greenhouse, Ashby, Lever, and (Stage 34) Workable. Adzuna is no longer
 * composed here, so new discovery never calls it (nor its enrichment). Its adapter stays in
 * ./providers/adzuna.ts untouched — rolling back is re-adding `adzunaProvider` to this list.
 */
const providers: JobProvider[] = [greenhouseProvider, ashbyProvider, leverProvider, workableProvider];

/** Explicit sponsorship statements in full descriptions — silence stays "not_stated". */
export function withSponsorshipRead(opportunity: Opportunity): Opportunity {
  if (opportunity.descriptionType !== "full" || opportunity.sponsorshipStatus !== "not_stated") return opportunity;
  const read = readSponsorship(opportunity.description);
  return { ...opportunity, sponsorshipStatus: read.status, sponsorshipEvidence: read.evidence };
}

export interface SearchOpportunitiesResult {
  opportunities: Opportunity[];
  /** Providers that failed — kept separate from an empty result set, which is a legitimate outcome. */
  failedProviders: { provider: string; message: string }[];
}

export async function searchOpportunities(query: JobSearchQuery): Promise<SearchOpportunitiesResult> {
  type Outcome =
    | { ok: true; provider: string; opportunities: Opportunity[] }
    | { ok: false; provider: string; message: string };

  const outcomes: Outcome[] = await Promise.all(
    providers.map(async (provider): Promise<Outcome> => {
      try {
        return { ok: true, provider: provider.name, opportunities: await provider.search(query) };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Unknown error";
        console.error(`[jobs] ${provider.name} search failed:`, message);
        return { ok: false, provider: provider.name, message };
      }
    })
  );

  const merged = outcomes.filter((o): o is Extract<Outcome, { ok: true }> => o.ok).flatMap((o) => o.opportunities);
  const { opportunities: deduped, replaced } = preferAtsOverAdzuna(merged);
  const opportunities = deduped.map(withSponsorshipRead);
  if (replaced.length > 0) console.info(`[jobs] ${replaced.length} Adzuna listing(s) replaced by the same role from an ATS board`);
  const failedProviders = outcomes
    .filter((o): o is Extract<Outcome, { ok: false }> => !o.ok)
    .map((o) => ({ provider: o.provider, message: o.message }));

  return { opportunities, failedProviders };
}
