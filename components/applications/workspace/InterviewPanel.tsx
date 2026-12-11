import { ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { RequirementEvidencePayload } from "@/lib/opportunity-intelligence/types";
import { EvidenceProject } from "@/lib/experience-types";
import { buildExperienceStories, outcomeFigures, relevantCapabilities } from "@/lib/applications/preparation";
import { profileAnalyses } from "@/lib/experience/profile";

const MAX_CHIPS = 3;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-4 grid grid-cols-[108px_minmax(0,1fr)] gap-x-4">
      <p className="pt-0.5 text-caption font-semibold uppercase tracking-[0.06em] text-ink-tertiary">{label}</p>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

interface InterviewPanelProps {
  requirements: RequirementEvidencePayload[];
  allProjects: EvidenceProject[];
  /** Opens the requirement-evidence drawer scoped to the requirements this story was matched to. */
  onViewRequirements: (projectName: string, requirementIds: string[]) => void;
}

/**
 * Interview preparation, story-first: one reusable story per project, built only from evidence Aora
 * matched to this role (direct/related). The story and result are the user's own recorded statements
 * — the result's headline figures are lifted verbatim from the outcome text, which is shown in full
 * underneath. No STAR narrative, no inferred actions, no invented outcomes. "Use this for" shows the
 * capability labels (frozen experience analysis) whose evidence was matched, else the project themes.
 */
export function InterviewPanel({ requirements, allProjects, onViewRequirements }: InterviewPanelProps) {
  const stories = buildExperienceStories(requirements, allProjects);

  if (stories.length === 0) {
    return <p className="text-body text-ink-secondary">Aora hasn&apos;t matched strong enough evidence yet to suggest interview stories for this role.</p>;
  }

  return (
    <div>
      <h2 className="text-heading font-semibold text-ink">Stories to prepare</h2>
      <p className="mt-1 max-w-[560px] text-meta text-ink-tertiary">Stories from the evidence Aora matched to this role — reusable across interview questions.</p>

      <div className="mt-5 divide-y divide-border border-t border-border">
        {stories.map((story) => {
          const capabilities = relevantCapabilities(story.projectId, [...story.actions, ...story.outcomes], profileAnalyses);
          const chips = (capabilities.length > 0 ? capabilities : (allProjects.find((p) => p.id === story.projectId)?.themes ?? [])).slice(0, MAX_CHIPS);
          const count = story.requirements.length;
          return (
            <section key={story.projectId} className="py-6">
              <h3 className="text-item font-semibold text-ink">{story.projectName}</h3>
              {story.context && <p className="mt-0.5 text-meta text-ink-secondary">{story.context}</p>}

              {story.actions.length > 0 && (
                <Row label="The story">
                  <ul className="flex list-disc flex-col gap-1.5 pl-4 text-body text-ink marker:text-ink-tertiary">
                    {story.actions.map((item) => (
                      <li key={item.id}>{item.text}</li>
                    ))}
                  </ul>
                </Row>
              )}

              {story.outcomes.length > 0 && (
                <Row label={story.outcomes.length === 1 ? "Result" : "Results"}>
                  <div className="flex flex-col gap-2">
                    {story.outcomes.map((item) => {
                      const figures = outcomeFigures(item.text);
                      return (
                        <div key={item.id} className="rounded-card bg-success-soft px-4 py-3">
                          {figures.length > 0 && (
                            <p className="text-section font-semibold tracking-[-0.01em] text-success tabular-nums">
                              {figures.map((f, i) => (
                                <span key={i}>
                                  {i > 0 && <span className="px-2 text-success/60">·</span>}
                                  {f}
                                </span>
                              ))}
                            </p>
                          )}
                          <p className={`${figures.length > 0 ? "mt-0.5 text-meta text-ink-secondary" : "text-body font-medium text-ink"}`}>{item.text}</p>
                        </div>
                      );
                    })}
                  </div>
                </Row>
              )}

              {chips.length > 0 && (
                <Row label="Use this for">
                  <div className="flex flex-wrap gap-1.5" title={capabilities.length > 0 ? "Capabilities Aora read from the evidence matched to this role" : "Themes from the demo experience"}>
                    {chips.map((c) => (
                      <span key={c} className="inline-flex h-7 items-center rounded-[6px] bg-paper-selected px-2.5 text-meta text-ink-secondary">
                        {c}
                      </span>
                    ))}
                  </div>
                  <button
                    onClick={() => onViewRequirements(story.projectName, story.requirements.map((r) => r.id))}
                    className="group mt-2.5 inline-flex items-center gap-1 text-meta font-medium text-accent-strong motion-interactive hover:text-accent cursor-pointer"
                  >
                    View {count} matched requirement{count === 1 ? "" : "s"} <ArrowRight size={13} strokeWidth={2} className="motion-nudge" />
                  </button>
                </Row>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
