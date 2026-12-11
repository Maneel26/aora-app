"use client";

import { ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { ChevronRight, CircleHelp, FileText, Info, Link2, MoreVertical, PenLine, Search, Upload, BarChart3, FileCheck } from "lucide-react";
import { EvidenceSourceType } from "@/lib/experience-types";
import { ExperienceProfile } from "@/lib/experience/types";
import { Button } from "@/components/ui/Button";
import { formatFullDate } from "@/components/applications/workspace/StageTag";
import { ExperienceDrawer } from "./ExperienceDrawer";
import { AddExperienceSheet, AddMode } from "./AddExperienceSheet";
import { checkPortfolioUrl } from "@/lib/experience-extraction/portfolio-url";
import { staleProjectIds } from "@/lib/experience/fingerprint";
import { PAGE_TITLE } from "@/components/ui/Typography";
import { tileFor } from "./projectTile";

interface MyExperienceExperienceProps {
  initialProfile: ExperienceProfile;
  /** Local authoring (development only): the add cards and source menus. Never in production. */
  authoring: boolean;
}

const SURFACE = "rounded-card bg-paper-raised shadow-surface ring-1 ring-hairline";


function hostPath(url: string): string {
  return url.replace(/^https:\/\//, "").replace(/\/$/, "");
}

function Hint({ text }: { text: string }) {
  return (
    <span className="group relative inline-flex">
      <CircleHelp size={15} strokeWidth={1.75} className="text-ink-tertiary" aria-label={text} />
      <span role="tooltip" className="pointer-events-none absolute left-1/2 top-full z-20 mt-1.5 hidden w-64 -translate-x-1/2 rounded-control bg-tooltip px-2.5 py-2 text-label font-normal leading-4 text-on-tooltip shadow-overlay group-hover:block">
        {text}
      </span>
    </span>
  );
}

function RowMenu({ items }: { items: { label: string; onSelect: () => void }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((v) => !v)} aria-label="Source actions" aria-haspopup="menu" aria-expanded={open} className="flex h-8 w-8 items-center justify-center rounded-control text-ink-tertiary motion-interactive motion-press-icon hover:bg-paper-hover hover:text-ink cursor-pointer">
        <MoreVertical size={16} strokeWidth={1.75} />
      </button>
      {open && (
        <div role="menu" className="animate-slide-in absolute right-0 top-full z-20 mt-1 w-48 rounded-card border border-border bg-paper-raised p-1 shadow-overlay">
          {items.map((item) => (
            <button key={item.label} role="menuitem" onClick={() => { setOpen(false); item.onSelect(); }} className="flex h-8 w-full items-center rounded-[6px] px-2.5 text-left text-meta text-ink-secondary motion-interactive hover:bg-paper-hover hover:text-ink cursor-pointer">
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function SourceRow({
  icon: Icon,
  label,
  value,
  meta,
  href,
  menu,
}: {
  icon: typeof Upload;
  label: string;
  value: string;
  meta: string | null;
  href?: string;
  menu: { label: string; onSelect: () => void }[] | null;
}) {
  return (
    <div className="flex items-center gap-4 px-5 py-4">
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-control bg-paper text-ink-secondary ring-1 ring-hairline ${label ? "" : "invisible"}`}>
        <Icon size={17} strokeWidth={1.75} />
      </span>
      <span className="w-24 shrink-0 text-body font-semibold text-ink">{label}</span>
      <span className="min-w-0 flex-1">
        {href ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className="block truncate text-body text-ink-secondary underline-offset-4 hover:text-ink hover:underline">
            {value}
          </a>
        ) : (
          <span className="block truncate text-body text-ink-secondary">{value}</span>
        )}
        {meta && <span className="mt-0.5 block truncate text-label text-ink-tertiary">{meta}</span>}
      </span>
      {menu && <RowMenu items={menu} />}
    </div>
  );
}

function AddCard({ icon: Icon, title, body, children }: { icon: typeof Upload; title: string; body: string; children: ReactNode }) {
  return (
    <div className={`${SURFACE} flex gap-3 p-4`}>
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-control bg-accent-subtle text-accent">
        <Icon size={17} strokeWidth={1.75} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-item font-semibold text-ink">{title}</p>
        <p className="mt-1 text-meta leading-5 text-ink-secondary">{body}</p>
        <div className="mt-3">{children}</div>
      </div>
    </div>
  );
}

/**
 * Emmanuel's demo profile, source-first: where Aora's understanding comes from, then the library it
 * matches against. The add cards and source menus exist only when running Aora locally (they write
 * the committed profile); the public site shows the same sources and library, read-only.
 */
export function MyExperienceExperience({ initialProfile, authoring }: MyExperienceExperienceProps) {
  const [profile, setProfile] = useState(initialProfile);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [add, setAdd] = useState<{ mode: AddMode; url?: string; projectId?: string } | null>(null);
  const [portfolioInput, setPortfolioInput] = useState("");
  const [query, setQuery] = useState("");

  const { cv, portfolios } = profile.sources;
  const bySource = (type: EvidenceSourceType) => {
    const projects = profile.projects.filter((p) => [...p.evidence, ...p.outcomes].some((s) => s.sourceType === type));
    const statements = profile.projects.flatMap((p) => [...p.evidence, ...p.outcomes]).filter((s) => s.sourceType === type);
    // Only real dates — an unknown date (null) is never shown as one.
    const latest = statements.map((s) => s.addedAt).filter((d): d is string => !!d).sort().at(-1) ?? null;
    return { projects: projects.length, statements: statements.length, latest };
  };
  const cvStats = bySource("cv");
  const manualStats = bySource("user_provided");
  // Local authoring only: owner-profile.json changed without its analyses being regenerated.
  const stale = authoring ? staleProjectIds(profile.projects, profile.analyses) : [];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return profile.projects;
    return profile.projects.filter((p) => `${p.name} ${p.product} ${p.themes.join(" ")}`.toLowerCase().includes(q));
  }, [profile.projects, query]);

  const activeProject = profile.projects.find((p) => p.id === activeId) ?? null;
  const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

  return (
    <div className="mx-auto max-w-4xl">
      <header>
        <h1 className={PAGE_TITLE}>My experience</h1>
        <p className="mt-1.5 text-body text-ink-secondary">
          {authoring ? "Add your background so Aora can match you with roles and help you prepare applications." : "The experience Aora uses to match roles and prepare applications."}
        </p>
      </header>

      {/* Public demo: say plainly whose experience this is. */}
      <div className="mt-7 flex items-start gap-3 rounded-card bg-wash px-4 py-3.5">
        <Info size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-ink-tertiary" aria-hidden="true" />
        <p className="text-meta leading-5 text-ink-secondary">
          <span className="block text-body font-medium text-ink">Demo experience</span>
          This demo uses Emmanuel&apos;s Product Design experience to show how Aora connects evidence to role requirements.
          {authoring && " Anything you approve here is saved to the demo profile and ships with the next deploy."}
        </p>
      </div>

      {authoring && (
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <AddCard icon={Upload} title={cv ? "Replace your CV" : "Upload your CV"} body="Aora extracts projects, evidence and outcomes for you to review.">
            <Button variant="accent" size="sm" onClick={() => setAdd({ mode: "cv" })}>
              {cv ? "Replace CV" : "Upload CV"}
            </Button>
            <p className="mt-2 text-label text-ink-tertiary">PDF · Max 5 MB</p>
          </AddCard>
          <AddCard icon={Link2} title="Add portfolio page" body="Aora reads a case study and suggests relevant experience.">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setAdd({ mode: "portfolio", url: portfolioInput.trim() || undefined });
              }}
              className="flex items-center gap-1.5"
            >
              <input
                value={portfolioInput}
                onChange={(e) => setPortfolioInput(e.target.value)}
                placeholder="https://www.edokpa.com/…"
                aria-label="Portfolio page URL"
                className="h-8 min-w-0 flex-1 rounded-control border border-border bg-paper-raised px-2.5 text-meta text-ink placeholder:text-ink-tertiary focus:border-accent focus:outline-none"
              />
              <Button type="submit" variant="secondary" size="sm" className="border-border text-accent-strong shadow-control">
                Add
              </Button>
            </form>
            <p className="mt-2 text-label text-ink-tertiary">{portfolioInput && !checkPortfolioUrl(portfolioInput).ok ? "Only edokpa.com pages can be imported." : "edokpa.com pages"}</p>
          </AddCard>
          <AddCard icon={PenLine} title="Add manually" body="Write about a project, what you did and its outcomes.">
            <Button variant="secondary" size="sm" onClick={() => setAdd({ mode: "manual" })} className="border-border shadow-control">
              Add project
            </Button>
          </AddCard>
        </div>
      )}

      <section className="mt-10">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-heading font-semibold text-ink">
            {authoring ? "Your sources" : "Sources"} <Hint text="Where Aora's understanding of this experience comes from. Every statement keeps its source." />
          </h2>
        </div>
        <div className={`${SURFACE} divide-y divide-border`}>
          <SourceRow
            icon={FileText}
            label="CV"
            value={cv ? cv.label : "Not added"}
            meta={cv ? [`Version ${cv.version}`, cv.updatedAt && `Updated ${formatFullDate(cv.updatedAt)}`, plural(cvStats.projects, "project")].filter(Boolean).join(" · ") : null}
            menu={authoring ? [{ label: cv ? "Replace CV" : "Upload CV", onSelect: () => setAdd({ mode: "cv" }) }] : null}
          />
          {portfolios.length === 0 ? (
            <SourceRow icon={Link2} label="Portfolio" value="Not added" meta={null} menu={authoring ? [{ label: "Add portfolio", onSelect: () => setAdd({ mode: "portfolio" }) }] : null} />
          ) : (
            portfolios.map((pf, i) => (
              <SourceRow
                key={pf.url}
                icon={Link2}
                label={i === 0 ? (portfolios.length > 1 ? "Portfolios" : "Portfolio") : ""}
                value={pf.label ?? hostPath(pf.url)}
                href={pf.url}
                meta={[
                  pf.pages.length > 0 ? `${plural(pf.pages.length, "page")} imported · ${pf.pages.map((pg) => pg.title).join(", ")}` : "Reference only — not imported",
                  pf.addedAt && `Added ${formatFullDate(pf.addedAt)}`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                menu={authoring ? [{ label: "Import a page", onSelect: () => setAdd({ mode: "portfolio", url: pf.url }) }] : null}
              />
            ))
          )}
          <SourceRow
            icon={PenLine}
            label="Manual"
            value={`${plural(manualStats.projects, "project")} · ${plural(manualStats.statements, "statement")}`}
            meta={manualStats.latest ? `Last added ${formatFullDate(manualStats.latest)}` : null}
            menu={authoring ? [{ label: "Add project", onSelect: () => setAdd({ mode: "manual" }) }] : null}
          />
        </div>
        {stale.length > 0 && (
          <p className="mt-3 rounded-control bg-warning-soft px-3 py-2 text-meta text-warning">
            {plural(stale.length, "project")} changed since {stale.length === 1 ? "its" : "their"} analysis (
            {stale.map((id) => profile.projects.find((p) => p.id === id)?.name ?? id).join(", ")}). Run <code>npm run experience:analyse</code> before committing.
          </p>
        )}
      </section>

      <section className="mt-10">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-heading font-semibold text-ink">
            Experience library <Hint text="The projects Aora matches against each role's requirements. Open one to see Aora's interpretations and the evidence behind them." />
          </h2>
          <div className="relative w-full max-w-[240px]">
            <Search size={14} strokeWidth={1.75} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects…"
              aria-label="Search projects"
              className="h-9 w-full rounded-control border border-border bg-paper-raised pl-8 pr-3 text-meta text-ink placeholder:text-ink-tertiary hover:border-border-strong focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15"
            />
          </div>
        </div>

        <div className="aora-stagger flex flex-col gap-2">
          {visible.map((project) => {
            const capabilityLabels = profile.analyses.find((a) => a.projectId === project.id)?.capabilities.map((c) => c.label) ?? [];
            const chips = (project.themes.length > 0 ? project.themes : capabilityLabels).slice(0, 3);
            const selected = drawerOpen && activeId === project.id;
            return (
              <button
                key={project.id}
                onClick={() => {
                  setActiveId(project.id);
                  setDrawerOpen(true);
                }}
                aria-pressed={selected}
                className={`${SURFACE} motion-interactive group flex w-full items-center gap-4 px-5 py-4 text-left cursor-pointer ${selected ? "!ring-2 !ring-accent/60" : "hover:bg-paper-hover hover:ring-hairline-strong active:bg-paper-selected"}`}
              >
                <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-[17px] font-semibold ${tileFor(project.name)}`} aria-hidden="true">
                  {project.name.charAt(0).toUpperCase()}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-item font-semibold text-ink">{project.name}</span>
                  <span className="mt-0.5 block truncate text-meta text-ink-secondary">{project.product}</span>
                  {chips.length > 0 && (
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      {chips.map((c) => (
                        <span key={c} className="rounded-[5px] bg-wash px-1.5 py-0.5 text-label text-ink-secondary">
                          {c}
                        </span>
                      ))}
                    </span>
                  )}
                </span>
                <span className="hidden shrink-0 flex-col gap-1 text-label text-ink-secondary sm:flex">
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <FileCheck size={13} strokeWidth={1.75} className="text-ink-tertiary" /> {project.evidence.length} evidence
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <BarChart3 size={13} strokeWidth={1.75} className="text-ink-tertiary" /> {plural(project.outcomes.length, "outcome")}
                  </span>
                </span>
                <ChevronRight size={16} strokeWidth={1.75} className="motion-nudge-lg shrink-0 text-ink-tertiary group-hover:text-ink-secondary" />
              </button>
            );
          })}
          {visible.length === 0 && <p className="px-1 py-6 text-meta text-ink-tertiary">No projects match &ldquo;{query}&rdquo;.</p>}
        </div>
      </section>

      <ExperienceDrawer
        project={activeProject}
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        analysis={activeProject ? (profile.analyses.find((a) => a.projectId === activeProject.id) ?? null) : null}
        onEdit={
          authoring && activeProject
            ? () => {
                setDrawerOpen(false);
                setAdd({ mode: "edit", projectId: activeProject.id });
              }
            : undefined
        }
      />

      {authoring && add && (
        <AddExperienceSheet
          mode={add.mode}
          projectId={add.projectId}
          initialUrl={add.url}
          profile={profile}
          onClose={() => setAdd(null)}
          onSaved={(next) => {
            setProfile(next);
            setAdd(null);
            setPortfolioInput("");
          }}
        />
      )}
    </div>
  );
}
