import { ArrowRight, ChevronRight } from "lucide-react";
import { RequirementEvidencePayload } from "@/lib/opportunity-intelligence/types";
import { EvidenceProject } from "@/lib/experience-types";
import { relevantCapabilities, summarizeProjectRelevance, thingsToPrepare } from "@/lib/applications/preparation";
import { profileAnalyses } from "@/lib/experience/profile";
import { TierLabel } from "@/components/opportunities/drawer/TierLabel";

const TOP_PROJECTS = 3;
const TOP_PREPARE = 3;
const MAX_CHIPS = 3;

interface OverviewPanelProps {
  /** The requirement whose evidence drawer is open — shown as selected until the drawer closes (Stage 46C). */
  activeRequirementId?: string | null;
  requirements: RequirementEvidencePayload[];
  coverage: "full" | "partial";
  allProjects: EvidenceProject[];
  onViewEvidence: (requirementId?: string) => void;
  onOpenProject: (projectId: string) => void;
}

/**
 * Overview: leads with the experience that makes this role relevant, then the first few things to
 * prepare for — never a deficit statistic up front, never the full analysis inline (that's the
 * drawer). Chips are existing data only: capability labels from the frozen experience analysis whose
 * supporting evidence was matched to this role, else the project's own themes.
 */
export function OverviewPanel({ requirements, coverage, allProjects, onViewEvidence, onOpenProject, activeRequirementId = null }: OverviewPanelProps) {
  const projects = summarizeProjectRelevance(requirements).slice(0, TOP_PROJECTS);
  const prepare = thingsToPrepare(requirements);

  return (
    <div className="flex flex-col gap-7">
      <section>
        <h2 className="text-heading font-semibold text-ink">Strongest experience for this role</h2>
        <p className="mt-0.5 text-meta text-ink-tertiary">The most relevant demo projects, based on the role&apos;s stated requirements.</p>
        {projects.length === 0 ? (
          <p className="mt-3 text-body text-ink-secondary">Aora hasn&apos;t matched evidence from the demo experience to this role&apos;s stated requirements.</p>
        ) : (
          <ul className="mt-3 divide-y divide-border">
            {projects.map((p) => {
              const project = allProjects.find((x) => x.id === p.projectId);
              const capabilities = relevantCapabilities(p.projectId, p.evidence, profileAnalyses);
              const chips = (capabilities.length > 0 ? capabilities : (project?.themes ?? [])).slice(0, MAX_CHIPS);
              return (
                <li key={p.projectId}>
                  <button
                    onClick={() => onOpenProject(p.projectId)}
                    className="group grid w-full grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-x-6 py-3.5 text-left cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-item font-semibold text-ink">{p.projectName}</p>
                      {project?.product && <p className="mt-0.5 text-meta text-ink-secondary">{project.product}</p>}
                      {chips.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-1.5" title={capabilities.length > 0 ? "Capabilities Aora read from the evidence matched to this role" : "Themes from the demo experience"}>
                          {chips.map((c) => (
                            <span key={c} className="inline-flex h-6 items-center rounded-[6px] bg-paper-selected px-2 text-label text-ink-secondary">
                              {c}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <p className="w-[124px] text-right text-meta text-ink-secondary tabular-nums">
                      {p.bestRelationship === "direct" ? "Directly supports" : "Supports"} {p.requirementCount} stated requirement{p.requirementCount === 1 ? "" : "s"}
                    </p>
                    <ChevronRight size={16} strokeWidth={1.75} className="motion-nudge text-ink-tertiary" aria-label="Open in CV" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="border-t border-border pt-6">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="text-heading font-semibold text-ink">Things to prepare for</h2>
          {prepare.length > TOP_PREPARE && (
            <span className="text-meta text-ink-tertiary tabular-nums">
              {TOP_PREPARE} of {prepare.length}
            </span>
          )}
        </div>
        {prepare.length === 0 ? (
          <p className="mt-1 text-body text-ink-secondary">Every stated requirement has some matched evidence from the demo experience.</p>
        ) : (
          <>
            <p className="mt-0.5 text-meta text-ink-tertiary">Stated requirements where the demo experience gives Aora little or no supporting evidence.</p>
            <ul className="mt-3 divide-y divide-border border-t border-border">
              {prepare.slice(0, TOP_PREPARE).map((r, i) => (
                <li key={r.id}>
                  <button
                    onClick={() => onViewEvidence(r.id)}
                    aria-pressed={activeRequirementId === r.id}
                    className={`motion-interactive group relative -mx-3 grid w-[calc(100%+1.5rem)] grid-cols-[28px_minmax(0,1fr)_auto_16px] items-start gap-x-4 rounded-control px-3 py-3.5 text-left cursor-pointer ${
                      activeRequirementId === r.id ? "bg-accent-subtle" : "hover:bg-row-hover"
                    }`}
                  >
                    {/* Selected while its evidence drawer is open — the same indigo edge as a selected role row. */}
                    <span aria-hidden="true" className={`motion-interactive absolute inset-y-2 left-0 w-[2px] rounded-full bg-accent ${activeRequirementId === r.id ? "opacity-100" : "scale-y-50 opacity-0"}`} />
                    <span className="pt-0.5 text-meta tabular-nums text-ink-tertiary">{String(i + 1).padStart(2, "0")}</span>
                    <span className="text-body text-ink">{r.summary}</span>
                    <TierLabel relationship={r.evidence.length === 0 ? "none" : r.relationship} className="mt-0.5" neutral />
                    <ChevronRight size={16} strokeWidth={1.75} className="motion-nudge mt-1 text-ink-tertiary" aria-label="View evidence" />
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <button
          onClick={() => onViewEvidence()}
          className="group mt-4 inline-flex items-center gap-1 text-meta font-medium text-accent-strong motion-interactive hover:text-accent cursor-pointer"
        >
          View all {requirements.length} requirement evidence <ArrowRight size={13} strokeWidth={2} className="motion-nudge" />
        </button>
        {coverage === "partial" && <p className="mt-3 text-label text-warning">Based on a partial listing excerpt.</p>}
      </section>
    </div>
  );
}
