import { RequirementEvidencePayload } from "@/lib/opportunity-intelligence/types";
import { EvidenceProject } from "@/lib/experience-types";
import { buildRelevantExperience, strongestFirst } from "@/lib/applications/preparation";

const MAX_EVIDENCE = 3;

/**
 * CV preparation (Stage 36), set like a working document: one section per project that this role's
 * requirements point to — the project's own description as context, its strongest matched evidence,
 * and only outcomes already matched to this role. Nothing generated or rewritten; order is for
 * scanning, not a ranking of the work.
 */
export function CvPanel({ requirements, allProjects }: { requirements: RequirementEvidencePayload[]; allProjects: EvidenceProject[] }) {
  const { relevant, notCited } = buildRelevantExperience(requirements, allProjects);

  if (relevant.length === 0) {
    return <p className="text-body text-ink-secondary">Aora hasn&apos;t matched evidence from the demo experience to this role&apos;s stated requirements.</p>;
  }

  return (
    <div>
      <h2 className="text-heading font-semibold text-ink">Relevant experience for this role</h2>
      <p className="mt-1 text-meta text-ink-tertiary">Statements from the demo experience, grouped by project — what a CV for this role could foreground.</p>

      <div className="mt-4 divide-y divide-border border-y border-border">
        {relevant.map((project) => {
          const context = allProjects.find((p) => p.id === project.projectId)?.product;
          const evidence = strongestFirst(requirements, project.evidence.filter((e) => e.type === "evidence")).slice(0, MAX_EVIDENCE);
          const outcomes = project.evidence.filter((e) => e.type === "outcome");
          return (
            <section key={project.projectId} id={`cv-project-${project.projectId}`} className="scroll-mt-6 py-5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="text-item font-semibold text-ink">{project.projectName}</h3>
                <p className="text-label text-ink-tertiary tabular-nums">
                  {project.bestRelationship === "direct" ? "Directly supports" : "Supports"} {project.requirementCount} stated requirement{project.requirementCount === 1 ? "" : "s"}
                </p>
              </div>
              {context && <p className="mt-0.5 text-meta text-ink-secondary">{context}</p>}

              {evidence.length > 0 && (
                <div className="mt-3 grid grid-cols-[88px_minmax(0,1fr)] gap-x-4">
                  <p className="pt-0.5 text-label font-medium text-ink-tertiary">Evidence</p>
                  <ul className="flex list-disc flex-col gap-1.5 pl-4 text-body text-ink marker:text-border-strong">
                    {evidence.map((item) => (
                      <li key={item.id}>{item.text}</li>
                    ))}
                  </ul>
                </div>
              )}
              {outcomes.length > 0 && (
                <div className="mt-3 grid grid-cols-[88px_minmax(0,1fr)] gap-x-4">
                  <p className="pt-0.5 text-label font-medium text-ink-tertiary">Outcome{outcomes.length === 1 ? "" : "s"}</p>
                  <ul className="flex flex-col gap-1.5 pl-4 text-body font-[550] text-ink">
                    {outcomes.map((item) => (
                      <li key={item.id}>{item.text}</li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })}
      </div>

      {notCited.length > 0 && (
        <p className="mt-4 text-meta text-ink-tertiary">
          <span className="text-ink-secondary">Not cited for this role:</span> {notCited.map((p) => p.name).join(" · ")} — not matched to this listing&apos;s stated requirements, not a judgement of the work.
        </p>
      )}
    </div>
  );
}
