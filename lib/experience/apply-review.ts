import { EvidenceProject, EvidenceSourceType, OutcomeStatement, generateStatementId } from "@/lib/experience-types";
import { ExperienceProfile } from "./types";

export interface ApprovedStatement {
  kind: "evidence" | "outcome";
  text: string;
  sourceExcerpt?: string;
}

export type ReviewTarget = { kind: "existing"; projectId: string } | { kind: "new"; name: string; product: string } | { kind: "ignore" };

export interface ReviewDecision {
  target: ReviewTarget;
  sourceType: EvidenceSourceType;
  /** e.g. the CV organisation or the portfolio page title. */
  sourceDetail?: string;
  /** Only the statements the reviewer approved (ticked), with any edits applied. */
  statements: ApprovedStatement[];
}

function slug(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "project";
}

/**
 * Applies reviewed, approved statements to the profile. Additive only: existing statements are never
 * edited or removed, and nothing is merged without an explicit "Add to …" decision. Returns the new
 * profile and which projects changed (those need a fresh ExperienceAnalysis before matching).
 */
export function applyReview(
  profile: Pick<ExperienceProfile, "projects">,
  decisions: ReviewDecision[],
  { now = new Date().toISOString(), newId = generateStatementId }: { now?: string; newId?: (prefix: string) => string } = {}
): { projects: EvidenceProject[]; changedProjectIds: string[] } {
  const projects = profile.projects.map((p) => ({ ...p, evidence: [...p.evidence], outcomes: [...p.outcomes] }));
  const changed = new Set<string>();

  for (const d of decisions) {
    const statements = d.statements.map((s) => ({ ...s, text: s.text.trim() })).filter((s) => s.text.length > 0);
    if (d.target.kind === "ignore" || statements.length === 0) continue;

    let project: EvidenceProject | undefined;
    if (d.target.kind === "existing") {
      const projectId = d.target.projectId;
      project = projects.find((p) => p.id === projectId);
      if (!project) throw new Error(`Unknown project ${projectId}.`);
    } else {
      const name = d.target.name.trim();
      if (!name) throw new Error("A new project needs a name.");
      if (!statements.some((s) => s.kind === "evidence")) throw new Error(`"${name}" needs at least one evidence statement.`);
      let id = slug(name);
      while (projects.some((p) => p.id === id)) id = `${slug(name)}-${newId("p").slice(-6)}`;
      project = { id, name, product: d.target.product.trim(), evidence: [], outcomes: [], themes: [], originSourceType: d.sourceType };
      projects.push(project);
    }

    for (const s of statements) {
      const statement: OutcomeStatement = {
        id: newId(`${project.id}-${s.kind}`),
        text: s.text,
        sourceType: d.sourceType,
        ...(d.sourceDetail ? { sourceDetail: d.sourceDetail } : {}),
        ...(s.sourceExcerpt ? { sourceExcerpt: s.sourceExcerpt } : {}),
        addedAt: now,
      };
      (s.kind === "evidence" ? project.evidence : project.outcomes).push(statement);
    }
    changed.add(project.id);
  }

  return { projects, changedProjectIds: [...changed] };
}

/** A manual owner edit of one project. Statements with an `id` keep their provenance (source, excerpt, date); new ones are Manual. */
export interface ProjectEdit {
  projectId: string;
  remove?: boolean;
  name?: string;
  product?: string;
  evidence?: { id?: string; text: string }[];
  outcomes?: { id?: string; text: string }[];
}

/**
 * Applies explicit owner edits (local authoring only). Editing a statement's text keeps where it
 * came from; removing a statement or project happens only because the owner asked for it here.
 * Returns the changed project ids (their analyses become stale and are regenerated).
 */
export function applyEdits(
  projects: EvidenceProject[],
  edits: ProjectEdit[],
  { now = new Date().toISOString(), newId = generateStatementId }: { now?: string; newId?: (prefix: string) => string } = {}
): { projects: EvidenceProject[]; changedProjectIds: string[] } {
  let next = projects.map((p) => ({ ...p, evidence: [...p.evidence], outcomes: [...p.outcomes] }));
  const changed = new Set<string>();
  for (const edit of edits) {
    const project = next.find((p) => p.id === edit.projectId);
    if (!project) throw new Error(`Unknown project ${edit.projectId}.`);
    if (edit.remove) {
      next = next.filter((p) => p.id !== edit.projectId);
      changed.add(edit.projectId);
      continue;
    }
    const rebuild = (kind: "evidence" | "outcome", items: { id?: string; text: string }[] | undefined, current: OutcomeStatement[]): OutcomeStatement[] => {
      if (!items) return current;
      return items
        .map((item) => ({ ...item, text: item.text.trim() }))
        .filter((item) => item.text.length > 0)
        .map((item) => {
          if (item.id) {
            const existing = current.find((s) => s.id === item.id);
            if (!existing) throw new Error(`Unknown ${kind} ${item.id} in ${project.name}.`);
            return { ...existing, text: item.text };
          }
          return { id: newId(`${project.id}-${kind}`), text: item.text, sourceType: "user_provided" as EvidenceSourceType, addedAt: now };
        });
    };
    const evidence = rebuild("evidence", edit.evidence, project.evidence);
    if (evidence.length === 0) throw new Error(`${project.name} needs at least one evidence statement.`);
    Object.assign(project, {
      name: edit.name?.trim() || project.name,
      product: edit.product !== undefined ? edit.product.trim() : project.product,
      evidence,
      outcomes: rebuild("outcome", edit.outcomes, project.outcomes),
    });
    changed.add(project.id);
  }
  return { projects: next, changedProjectIds: [...changed] };
}
