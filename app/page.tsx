import { OpportunitiesDiscovery } from "@/components/opportunities/OpportunitiesDiscovery";

/**
 * Discovery now runs client-side (see OpportunitiesDiscovery) so it can read the persisted Search
 * Brief from localStorage — a Server Component render has no access to that. This page is just the
 * route entry point.
 */
export default function OpportunitiesPage() {
  return <OpportunitiesDiscovery />;
}
