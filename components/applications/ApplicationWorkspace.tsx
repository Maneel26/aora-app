"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useListingReconciliation } from "@/lib/applications/useListingReconciliation";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { AoraLoader } from "@/components/brand/AoraLoader";
import { AnalysingIllustration, ApplicationsIllustration, EmptyState } from "@/components/brand/Illustrations";
import { JobDescriptionTab } from "@/components/opportunities/drawer/JobDescriptionTab";
import { Opportunity } from "@/lib/types";
import { OpportunityIntelligencePayload } from "@/lib/opportunity-intelligence/types";
import { OpportunitySnapshot } from "@/lib/applications/types";
import { useOpportunityRecords } from "@/lib/applications/useOpportunityRecords";
import { useSearchPreferences } from "@/lib/search-preferences/useSearchPreferences";
import { profileProjects } from "@/lib/experience/profile";
import { applicationStage } from "@/lib/applications/destination";
import { WorkspaceRail } from "./workspace/WorkspaceRail";
import { SubmitPrompt, WorkspaceAction } from "./workspace/WorkspaceAction";
import { WorkspaceDrawer } from "./workspace/WorkspaceDrawer";
import { OverviewPanel } from "./workspace/OverviewPanel";
import { CvPanel } from "./workspace/CvPanel";
import { QuestionsPanel } from "./workspace/QuestionsPanel";
import { InterviewPanel } from "./workspace/InterviewPanel";
import { EvidenceScope, RequirementEvidenceHeader, RequirementEvidenceList, useEvidenceFilter } from "./workspace/RequirementEvidence";

type WorkspaceTab = "overview" | "cv" | "questions" | "interview";
type DrawerKind = "evidence" | "description" | null;

/**
 * Rebuilds an Opportunity from the stored snapshot for the job-description drawer, which renders an
 * Opportunity. Fields the snapshot doesn't carry get honest "unknown" defaults, never guesses.
 */
function toOpportunityLike(snapshot: OpportunitySnapshot): Opportunity {
  return {
    id: snapshot.id,
    source: snapshot.source,
    sourceJobId: snapshot.id,
    title: snapshot.title,
    company: snapshot.company,
    location: snapshot.location,
    locationCountryCode: null,
    locationLocality: null,
    description: snapshot.description,
    descriptionType: snapshot.descriptionType,
    salaryMin: snapshot.salaryMin,
    salaryMax: snapshot.salaryMax,
    currency: snapshot.currency,
    salaryIsEstimate: snapshot.salaryIsEstimate,
    workArrangement: null,
    createdAt: snapshot.createdAt,
    originalUrl: snapshot.originalUrl,
    applicationUrl: snapshot.applicationUrl,
    sponsorshipStatus: "not_stated",
  };
}

const UNAVAILABLE_COPY: Record<"not_relevant" | "uncertain", string> = {
  not_relevant: "Aora didn't classify this listing as digital product design, so no requirements or evidence matches were generated for it.",
  uncertain: "The available listing information didn't give Aora enough to confidently analyse this role.",
};

export function ApplicationWorkspace({ opportunityId }: { opportunityId: string }) {
  const { records, hydrated, markApplied, unmarkApplied, recordApplicationOpened, updatePreparation, captureIntelligence, applyListingChecks } = useOpportunityRecords();
  useListingReconciliation(records, hydrated, applyListingChecks);
  const { preferences } = useSearchPreferences();
  const record = records[opportunityId] ?? null;
  const [recovering, setRecovering] = useState(false);
  const [recoveryFailed, setRecoveryFailed] = useState<null | "failed" | "not_listed" | "unsupported">(null);
  const attemptedRef = useRef<string | null>(null);
  const [tab, setTab] = useState<WorkspaceTab>("overview");
  const [drawer, setDrawer] = useState<DrawerKind>(null);
  const [evidenceFilter, setEvidenceFilter] = useEvidenceFilter();
  const [focusRequirement, setFocusRequirement] = useState<string | null>(null);
  const [evidenceScope, setEvidenceScope] = useState<EvidenceScope | null>(null);
  // "Not yet" hides the submit question for this visit only; nothing is stored.
  const [deferred, setDeferred] = useState(false);
  const closeDrawer = useCallback(() => setDrawer(null), []);

  // Recovers intelligence that was never captured — e.g. the user navigated here before the
  // drawer's in-flight analysis resolved. Calls the exact same, unmodified intelligence endpoint;
  // usually an instant hit against its server-side cache. At most one attempt per visit.
  useEffect(() => {
    if (!record || record.intelligence || attemptedRef.current === opportunityId) return;
    attemptedRef.current = opportunityId;
    setRecovering(true);
    setRecoveryFailed(null);

    fetch("/api/opportunities/intelligence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      // The server analyses its own copy of the listing, found by id on the employer's board.
      body: JSON.stringify({ id: opportunityId }),
    })
      .then(async (res) => {
        if (res.status === 404) throw new Error("not_listed");
        if (res.status === 400) throw new Error("unsupported");
        if (!res.ok) throw new Error("failed");
        return res.json() as Promise<OpportunityIntelligencePayload>;
      })
      .then((payload) => captureIntelligence(opportunityId, payload))
      .catch((e: Error) => setRecoveryFailed(e.message === "not_listed" || e.message === "unsupported" ? e.message : "failed"))
      .finally(() => setRecovering(false));
    // record.opportunity is stable snapshot data for a given id — only the id and presence of
    // already-captured intelligence should ever re-trigger this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opportunityId, record?.intelligence, captureIntelligence]);

  if (!hydrated) return null;

  if (!record || record.status === "none") {
    return (
      <div>
        <Link href="/applications" className="inline-flex items-center gap-1 text-meta text-ink-tertiary motion-interactive hover:text-ink">
          <ArrowLeft size={14} strokeWidth={1.75} /> Applications
        </Link>
        <EmptyState
          illustration={<ApplicationsIllustration />}
          title="This opportunity isn't in your Applications"
          action={
            <Link href="/" className="text-meta font-medium text-accent-strong underline-offset-4 hover:underline">
              Browse opportunities
            </Link>
          }
          className="mt-6"
        >
          Mark it as interested in Opportunities to start preparing for it here.
        </EmptyState>
      </div>
    );
  }

  const { opportunity, intelligence } = record;
  const available = intelligence?.status === "available" ? intelligence : null;
  const unavailable = intelligence?.status === "unavailable" ? intelligence : null;
  const showSubmitPrompt = applicationStage(record) === "application_opened" && !!opportunity.applicationUrl && !deferred;

  let panel: React.ReactNode;
  if (!intelligence) {
    panel = recovering ? (
      <AoraLoader message="Aora is analysing this role against the demo experience — this can take up to a minute." illustration={<AnalysingIllustration />} className="py-12" />
    ) : recoveryFailed === "not_listed" ? (
      <p className="text-body text-ink-secondary">This role is no longer published on the employer&apos;s job board, so Aora can&apos;t analyse it. Your saved activity for it is kept here.</p>
    ) : recoveryFailed === "unsupported" ? (
      <p className="text-body text-ink-secondary">Aora can only analyse roles from the employer job boards it supports.</p>
    ) : recoveryFailed ? (
      <p className="text-body text-ink-secondary">Aora couldn&apos;t reach its analysis just now. Refresh this page to try again.</p>
    ) : null;
  } else if (unavailable) {
    panel = <p className="text-body text-ink-secondary">{UNAVAILABLE_COPY[unavailable.reason]}</p>;
  } else if (available) {
    panel =
      tab === "overview" ? (
        <OverviewPanel
          requirements={available.requirements}
          coverage={available.analysisCoverage}
          allProjects={profileProjects}
          activeRequirementId={drawer === "evidence" ? focusRequirement : null}
          onViewEvidence={(requirementId) => {
            setEvidenceFilter("all");
            setEvidenceScope(null);
            setFocusRequirement(requirementId ?? null);
            setDrawer("evidence");
          }}
          onOpenProject={(projectId) => {
            setTab("cv");
            setTimeout(() => document.getElementById(`cv-project-${projectId}`)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
          }}
        />
      ) : tab === "cv" ? (
        <CvPanel requirements={available.requirements} allProjects={profileProjects} />
      ) : tab === "questions" ? (
        <QuestionsPanel
          opportunityTitle={opportunity.title}
          opportunityCompany={opportunity.company}
          requirements={available.requirements}
          interestedThemes={preferences.interestedThemes}
          answers={record.preparation.answers}
          onSaveAnswers={(answers) => updatePreparation(opportunity.id, { answers })}
        />
      ) : (
        <InterviewPanel
          requirements={available.requirements}
          allProjects={profileProjects}
          onViewRequirements={(label, ids) => {
            setEvidenceFilter("all");
            setFocusRequirement(null);
            setEvidenceScope({ label, ids });
            setDrawer("evidence");
          }}
        />
      );
  }

  return (
    // Navigation | Role context | Workspace: the rail keeps the role in view; the workspace carries
    // the tabs and the application action, which stays available on every tab.
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[316px_minmax(0,1fr)] lg:gap-0">
      <aside className="lg:sticky lg:top-6 lg:self-start lg:border-r lg:border-border lg:pr-8">
        <WorkspaceRail record={record} sponsorship={(available ?? unavailable)?.sponsorship ?? null} onOpenDescription={() => setDrawer("description")} />
      </aside>

      <section className="min-w-0 lg:pl-8">
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3 border-b border-border">
          <UnderlineTabs
            rule={false}
            size="lg"
            active={tab}
            onChange={setTab}
            tabs={[
              { id: "overview", label: "Overview" },
              { id: "cv", label: "CV" },
              { id: "questions", label: "Questions" },
              { id: "interview", label: "Interview" },
            ]}
          />
          <div className="pb-3">
            <WorkspaceAction
              record={record}
              deferred={deferred}
              onOpenApplication={() => recordApplicationOpened(opportunity.id)}
              onConfirmApplied={() => markApplied(opportunity.id)}
              onUndoApplied={() => unmarkApplied(opportunity.id)}
            />
          </div>
        </div>

        {showSubmitPrompt && (
          <div className="mt-4">
            <SubmitPrompt record={record} onConfirmApplied={() => markApplied(opportunity.id)} onDefer={() => setDeferred(true)} />
          </div>
        )}

        <div key={tab} className="motion-content-in mt-6 max-w-[760px]">{panel}</div>
      </section>

      {available && (
        <WorkspaceDrawer
          open={drawer === "evidence"}
          onClose={closeDrawer}
          kind="detail"
          title="Requirement evidence"
          subtitle={`${opportunity.title} · ${opportunity.company ?? "Company not stated"}`}
          header={
            <RequirementEvidenceHeader
              requirements={available.requirements}
              filter={evidenceFilter}
              onFilter={setEvidenceFilter}
              scope={evidenceScope}
              onClearScope={() => setEvidenceScope(null)}
            />
          }
        >
          <RequirementEvidenceList requirements={available.requirements} filter={evidenceFilter} focusId={focusRequirement} scope={evidenceScope} />
        </WorkspaceDrawer>
      )}
      <WorkspaceDrawer open={drawer === "description"} onClose={closeDrawer} title="Job description" subtitle={`${opportunity.title} · ${opportunity.company ?? "Company not stated"}`}>
        <div className="pt-4">
          <JobDescriptionTab opportunity={toOpportunityLike(opportunity)} />
        </div>
      </WorkspaceDrawer>
    </div>
  );
}
