import { ApplicationsExperience } from "@/components/applications/ApplicationsExperience";

/**
 * Applications state lives in localStorage (client-only), same reasoning as the Opportunities feed
 * reading the Search Brief — a Server Component render has no access to it, so this page is just
 * the route entry point.
 */
export default function ApplicationsPage() {
  return <ApplicationsExperience />;
}
