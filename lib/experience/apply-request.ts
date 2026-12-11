import { EvidenceSourceType } from "@/lib/experience-types";
import { ProjectEdit, ReviewDecision } from "./apply-review";
import { PROFILE_LIMITS } from "./validate-profile";

export interface ApplyRequest {
  decisions: ReviewDecision[];
  /** Explicit manual edits/removals of existing projects. */
  edits: ProjectEdit[];
  cv?: { label: string; fileName: string; version: string };
  /** A portfolio site (added as a reference) and, optionally, a page imported from it. */
  portfolio?: { url: string; label?: string; importedPage?: { url: string; title: string } };
}

type Parsed = { ok: true; value: ApplyRequest } | { ok: false; status: 400 | 413; error: string };
const fail = (error: string, status: 400 | 413 = 400): Parsed => ({ ok: false, status, error });
const s = (v: unknown, max: number) => typeof v === "string" && v.length <= max;
const SOURCES: EvidenceSourceType[] = ["user_provided", "cv", "portfolio"];

/** Validates the authoring "apply" request before anything touches the profile file. */
export function parseApplyRequest(raw: string): Parsed {
  if (raw.length > 250_000) return fail("This request is too large.", 413);
  let body: Partial<ApplyRequest>;
  try {
    body = JSON.parse(raw);
  } catch {
    return fail("Invalid request body.");
  }
  if (!body || typeof body !== "object" || !Array.isArray(body.decisions) || body.decisions.length > PROFILE_LIMITS.projects) return fail("Invalid decisions.");

  for (const d of body.decisions) {
    if (!d || typeof d !== "object" || !SOURCES.includes(d.sourceType)) return fail("Invalid source.");
    if (d.sourceDetail !== undefined && !s(d.sourceDetail, PROFILE_LIMITS.detailChars)) return fail("Invalid source detail.");
    const t = d.target;
    if (!t || !["existing", "new", "ignore"].includes(t.kind)) return fail("Invalid target.");
    if (t.kind === "existing" && !s(t.projectId, 120)) return fail("Invalid project.");
    if (t.kind === "new" && (!s(t.name, PROFILE_LIMITS.nameChars) || !s(t.product, PROFILE_LIMITS.productChars))) return fail("Invalid new project.");
    if (!Array.isArray(d.statements) || d.statements.length > PROFILE_LIMITS.statementsPerProject) return fail("Too many statements.", 413);
    for (const st of d.statements) {
      if (!st || (st.kind !== "evidence" && st.kind !== "outcome") || !s(st.text, PROFILE_LIMITS.statementChars)) return fail("Statements must be under 600 characters.", 413);
      if (st.sourceExcerpt !== undefined && !s(st.sourceExcerpt, PROFILE_LIMITS.excerptChars)) return fail("Invalid source excerpt.", 413);
    }
  }
  const edits = body.edits ?? [];
  if (!Array.isArray(edits) || edits.length > PROFILE_LIMITS.projects) return fail("Invalid edits.");
  for (const e of edits) {
    if (!e || typeof e !== "object" || !s(e.projectId, 120)) return fail("Invalid edit.");
    if (e.name !== undefined && !s(e.name, PROFILE_LIMITS.nameChars)) return fail("Invalid project name.");
    if (e.product !== undefined && !s(e.product, PROFILE_LIMITS.productChars)) return fail("Invalid project description.");
    for (const list of [e.evidence, e.outcomes]) {
      if (list === undefined) continue;
      if (!Array.isArray(list) || list.length > PROFILE_LIMITS.statementsPerProject) return fail("Too many statements.", 413);
      if (!list.every((st) => st && s(st.text, PROFILE_LIMITS.statementChars) && (st.id === undefined || s(st.id, 200)))) return fail("Statements must be under 600 characters.", 413);
    }
  }
  if (body.cv !== undefined && (!s(body.cv?.label, 200) || !s(body.cv?.fileName, 200) || !s(body.cv?.version, 80) || !body.cv.version.trim())) return fail("Invalid CV source (label, file name and version are needed).");
  if (body.portfolio !== undefined) {
    const p = body.portfolio;
    if (!p || !s(p.url, 300) || !/^https:\/\/[^\s]+$/.test(p.url)) return fail("Portfolio must be a full https:// address.");
    if (p.label !== undefined && !s(p.label, 120)) return fail("Invalid portfolio label.");
    if (p.importedPage !== undefined && (!s(p.importedPage.url, 300) || !s(p.importedPage.title, 200))) return fail("Invalid portfolio page.");
  }
  return { ok: true, value: { decisions: body.decisions, edits, cv: body.cv, portfolio: body.portfolio } };
}
