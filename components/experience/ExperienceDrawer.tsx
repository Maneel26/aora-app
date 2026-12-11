"use client";

import { useState } from "react";
import { BarChart3 } from "lucide-react";
import { EvidenceProject, EvidenceStatement, OutcomeStatement } from "@/lib/experience-types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { WorkspaceDrawer } from "@/components/applications/workspace/WorkspaceDrawer";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { statementSourceLabel } from "@/lib/experience/source-label";
import { tileFor } from "./projectTile";

interface ExperienceDrawerProps {
  project: EvidenceProject | null;
  open: boolean;
  onClose: () => void;
  /** The stored analysis matching uses for this project — never re-run from here. */
  analysis: ExperienceAnalysis | null;
  /** Local owner authoring only — absent on every deployed build. */
  onEdit?: () => void;
}

type Tab = "overview" | "evidence" | "outcomes" | "themes";

/** A section introduction (all interpretations, all evidence…), shown once — a heading with a one-line note. */
function SectionTitle({ title, note }: { title: string; note?: string }) {
  return (
    <div>
      <h3 className="text-section font-semibold tracking-[-0.01em] text-ink">{title}</h3>
      {note && <p className="mt-1 text-meta text-ink-secondary">{note}</p>}
    </div>
  );
}

type Statementish = EvidenceStatement | OutcomeStatement;

/**
 * Where statements came from: quiet 11px text, never a competing label. Hover shows the quoted
 * original(s) when there are any.
 */
function SourceLine({ label, statements, className = "" }: { label: string; statements: Statementish[]; className?: string }) {
  const excerpts = statements.map((s) => s.sourceExcerpt).filter(Boolean);
  return (
    <p className={`text-caption text-ink-tertiary ${className}`} title={excerpts.length > 0 ? excerpts.map((e) => `Source: “${e}”`).join("\n") : undefined}>
      Source: {label}
    </p>
  );
}

/**
 * One statement in a 16px marker column + text column, so it visibly hangs under its "Evidence" /
 * "Outcome" label. Evidence: indigo dot, 13px secondary ink. Outcome: the chart mark, 13px/500 in
 * full ink — after the titles, the results are what the eye should catch. Text exactly as written. `showSource` attaches its own source line.
 */
/** `primary`: the statement is the page's main content (the Evidence tab), so evidence reads in full ink too. */
function Statement({ s, outcome = false, showSource, primary = false }: { s: Statementish; outcome?: boolean; showSource: boolean; primary?: boolean }) {
  return (
    <li className="grid grid-cols-[16px_minmax(0,1fr)] gap-x-2.5">
      <span aria-hidden="true" className="flex h-5 items-center justify-center">
        {outcome ? <BarChart3 size={14} strokeWidth={2} className="text-accent" /> : <span className="h-[5px] w-[5px] rounded-full bg-accent" />}
      </span>
      <span className="min-w-0">
        <span className={`block text-meta leading-5 ${outcome ? "font-[550] text-ink" : primary ? "text-ink" : "text-ink-secondary"}`}>{s.text}</span>
        {showSource && <SourceLine label={statementSourceLabel(s)} statements={[s]} className="mt-0.5" />}
      </span>
    </li>
  );
}

function StatementList({ items, outcome = false, showSource, primary = false, className = "" }: { items: Statementish[]; outcome?: boolean; showSource: boolean; primary?: boolean; className?: string }) {
  return (
    <ul className={`flex flex-col gap-2.5 ${className}`}>
      {items.map((s) => (
        <Statement key={s.id} s={s} outcome={outcome} showSource={showSource} primary={primary} />
      ))}
    </ul>
  );
}

/** "Evidence" / "Outcome" — a small sentence-case semantic label, not a system heading. */
const GROUP_LABEL = "text-label font-semibold text-ink-tertiary";

/**
 * The statements an interpretation cites. When they all come from one source, that source closes the
 * block once; when sources differ, each statement carries its own, so it's never unclear which
 * statement came from the CV, a portfolio page or manual entry. The whole group sits in an indented
 * column with a quiet rule, so it reads as the support for the interpretation above it.
 */
function CitedStatements({ evidence, outcomes }: { evidence: Statementish[]; outcomes: Statementish[] }) {
  const all = [...evidence, ...outcomes];
  if (all.length === 0) return null;
  const sources = [...new Set(all.map(statementSourceLabel))];
  const perStatement = sources.length > 1;
  return (
    <div className="mt-4 border-l-2 border-hairline-strong pl-4">
      {evidence.length > 0 && (
        <div>
          <p className={GROUP_LABEL}>Evidence</p>
          <StatementList items={evidence} showSource={perStatement} className="mt-1.5" />
        </div>
      )}
      {outcomes.length > 0 && (
        <div className={evidence.length > 0 ? "mt-3.5" : ""}>
          <p className={GROUP_LABEL}>{outcomes.length === 1 ? "Outcome" : "Outcomes"}</p>
          <StatementList items={outcomes} outcome showSource={perStatement} className="mt-1.5" />
        </div>
      )}
      {!perStatement && <SourceLine label={sources[0]} statements={all} className="mt-3.5" />}
    </div>
  );
}

/**
 * One project, read as an inspection panel. Overview introduces Aora's interpretation once, then each
 * stored interpretation (title → Aora's explanation → the evidence and outcomes it cites →
 * where they came from) — exactly the statements it cites (an outcome appears under every
 * interpretation that actually cites it). Evidence and Outcomes list the project's statements once,
 * with their sources; Skills & themes separates the tags written for the project from Aora's
 * interpretation labels.
 */
export function ExperienceDrawer({ project, open, onClose, analysis, onEdit }: ExperienceDrawerProps) {
  const [tab, setTab] = useState<Tab>("overview");
  const [shownFor, setShownFor] = useState<string | null>(null);
  if (project && project.id !== shownFor) {
    setShownFor(project.id);
    setTab("overview");
  }
  if (!project) return null;

  const byId = new Map<string, EvidenceStatement | OutcomeStatement>([...project.evidence, ...project.outcomes].map((s) => [s.id, s]));
  const cited = new Set<string>();
  const capabilities = (analysis?.capabilities ?? []).map((cap) => {
    const evidence: EvidenceStatement[] = [];
    const outcomes: OutcomeStatement[] = [];
    for (const ref of cap.supportingEvidence) {
      const statement = byId.get(ref.id);
      if (!statement) continue;
      cited.add(ref.id);
      (ref.type === "evidence" ? evidence : outcomes).push(statement);
    }
    return { cap, evidence, outcomes };
  });
  const uncited = [...project.evidence, ...project.outcomes].filter((s) => !cited.has(s.id));

  const tile = tileFor(project.name);
  return (
    <WorkspaceDrawer
      open={open}
      onClose={onClose}
      title={project.name}
      subtitle={project.product}
      width="narrow"
      kind="detail"
      objectKey={project.id}
      leading={
        <span aria-hidden="true" className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-[10px] text-section font-semibold ${tile}`}>
          {project.name.charAt(0).toUpperCase()}
        </span>
      }
      header={
        <>
          {onEdit && (
            <button onClick={onEdit} className="mb-5 ml-16 inline-flex items-center text-meta font-medium text-accent-strong underline-offset-4 hover:underline cursor-pointer">
              Edit project
            </button>
          )}
          <UnderlineTabs
            rule={false}
            active={tab}
            onChange={setTab}
            className="-mb-4"
            tabs={[
              { id: "overview", label: "Overview" },
              { id: "evidence", label: `Evidence (${project.evidence.length})` },
              { id: "outcomes", label: `Outcomes (${project.outcomes.length})` },
              { id: "themes", label: "Skills & themes" },
            ]}
          />
        </>
      }
    >
      <div key={tab} className="motion-content-in pt-5">
        {tab === "overview" && (
          <>
            <SectionTitle title="Aora’s interpretation" note="What Aora understands from this project’s evidence." />
            {capabilities.length === 0 ? (
              <p className="mt-6 text-meta text-ink-secondary">Aora hasn&apos;t found a clearly supported interpretation of this project.</p>
            ) : (
              <div className="mt-2 divide-y divide-hairline">
                {capabilities.map(({ cap, evidence, outcomes }) => (
                  <article key={cap.id} className="py-6">
                    <h4 className="text-heading font-semibold text-ink">{cap.label}</h4>
                    <p className="mt-2 text-body text-ink-secondary">{cap.description}</p>
                    <CitedStatements evidence={evidence} outcomes={outcomes} />
                  </article>
                ))}
              </div>
            )}
            {uncited.length > 0 && (
              <section className="border-t border-border pt-6">
                <SectionTitle title="Not part of an interpretation" note="Statements in this project that no interpretation above cites." />
                <StatementList items={uncited} showSource className="mt-4" />
              </section>
            )}
          </>
        )}

        {tab === "evidence" &&
          (project.evidence.length > 0 ? (
            <>
              <SectionTitle title="Evidence" note="What was done on this project, as written." />
              <StatementList items={project.evidence} showSource primary className="mt-5 !gap-4" />
            </>
          ) : (
            <p className="text-meta text-ink-secondary">No evidence statements yet.</p>
          ))}

        {tab === "outcomes" &&
          (project.outcomes.length > 0 ? (
            <>
              <SectionTitle title="Outcomes" note="Results recorded for this project, as written." />
              <StatementList items={project.outcomes} outcome showSource className="mt-5 !gap-4" />
            </>
          ) : (
            <p className="text-meta text-ink-secondary">No outcomes recorded for this project.</p>
          ))}

        {tab === "themes" && (
          <>
            <SectionTitle title="Themes" note="Written for this project." />
            {project.themes.length > 0 ? (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {project.themes.map((t) => (
                  <span key={t} className="rounded-[5px] bg-wash px-2 py-1 text-meta text-ink-secondary">
                    {t}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-meta text-ink-secondary">No themes written for this project.</p>
            )}
            {capabilities.length > 0 && (
              <section className="mt-6 border-t border-border pt-6">
                <SectionTitle title="Aora’s interpretations" note="Read by Aora from the evidence — see Overview for what supports each one." />
                <div className="mt-4 flex flex-wrap gap-1.5">
                  {capabilities.map(({ cap }) => (
                    <span key={cap.id} className="rounded-[5px] bg-accent-subtle px-2 py-1 text-meta text-accent-strong">
                      {cap.label}
                    </span>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </WorkspaceDrawer>
  );
}
