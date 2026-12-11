import { ApplicationWorkspace } from "@/components/applications/ApplicationWorkspace";

export default async function ApplicationWorkspacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ApplicationWorkspace opportunityId={decodeURIComponent(id)} />;
}
