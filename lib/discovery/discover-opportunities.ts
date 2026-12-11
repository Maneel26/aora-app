import { Opportunity } from "@/lib/types";
import { SearchPreferences } from "@/lib/profile-types";
import { searchOpportunities } from "@/lib/jobs/job-service";
import { applyTitleGuard } from "./title-guard";

/** Aora V1 is UK-only — a product-level constraint, not a Search Brief field. */
const V1_COUNTRIES = ["gb"];

export interface DiscoverOpportunitiesResult {
  opportunities: Opportunity[];
  failedProviders: { provider: string; message: string }[];
  fetchedAt: number;
}

/**
 * Discovery relevance only — "is this the kind of opportunity the brief asked for." The provider
 * query is built from the brief's roles (UK always); the ATS adapters apply their deterministic UK
 * eligibility rules; the title guard removes lexical false positives. Salary, work style and
 * sponsorship are preferences applied in the feed, never here. Evidence matching is a completely
 * separate system (lib/opportunity-intelligence/) that only runs per-opportunity, on demand.
 */
export async function discoverOpportunities(preferences: SearchPreferences): Promise<DiscoverOpportunitiesResult> {
  const fetchedAt = Date.now();
  const roles = preferences.roles.map((r) => r.trim()).filter(Boolean);
  if (roles.length === 0) return { opportunities: [], failedProviders: [], fetchedAt };

  const { opportunities, failedProviders } = await searchOpportunities({ keywords: roles, countries: V1_COUNTRIES, resultsPerPage: 20 });

  // Defence in depth: the active providers only emit UK-eligible roles, but nothing non-UK may
  // reach the V1 feed whatever a future provider does.
  const ukOnly = opportunities.filter((o) => o.locationCountryCode === "gb");
  return { opportunities: applyTitleGuard(ukOnly), failedProviders, fetchedAt };
}
