import { EvidenceProject, EvidenceSourceType, EvidenceStatement } from "@/lib/experience-types";
import { CvSource, OwnerAnalyses, OwnerAnalysis, OwnerProfile, PortfolioSource } from "./types";

/**
 * Deterministic, defensive validation for the owner files — used when they're loaded and before the
 * local authoring tools write them. Bounded sizes (the profile ships in the client bundle), known
 * source types, unique stable ids, https-only portfolio URLs, analyses only for existing projects.
 */
export const PROFILE_LIMITS = {
  projects: 40,
  statementsPerProject: 60,
  statementChars: 600,
  excerptChars: 1_500,
  nameChars: 120,
  productChars: 500,
  detailChars: 160,
  themes: 20,
  themeChars: 60,
  portfolios: 10,
  pagesPerPortfolio: 50,
} as const;

const SOURCE_TYPES: EvidenceSourceType[] = ["user_provided", "cv", "portfolio"];
const ID = /^[a-z0-9][a-z0-9._-]{0,160}$/i;

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

const str = (v: unknown, max: number, allowEmpty = false): v is string => typeof v === "string" && v.length <= max && (allowEmpty || v.trim().length > 0);
const optStr = (v: unknown, max: number) => v === undefined || str(v, max);
/** A date string or null (unknown). Placeholder dates are represented as null, never as a fake value. */
const dateOrNull = (v: unknown): v is string | null => v === null || (typeof v === "string" && v.length <= 40 && !Number.isNaN(Date.parse(v)));
const httpsUrl = (v: unknown): v is string => str(v, 300) && /^https:\/\/[^\s]+$/.test(v);

function statements(list: unknown, label: string, ids: Set<string>): Result<EvidenceStatement[]> {
  if (!Array.isArray(list)) return { ok: false, error: `${label} must be a list.` };
  const out: EvidenceStatement[] = [];
  for (const raw of list) {
    const s = raw as Partial<EvidenceStatement>;
    if (!s || typeof s !== "object" || !str(s.id, 200) || !ID.test(s.id)) return { ok: false, error: `${label}: invalid id.` };
    if (ids.has(s.id)) return { ok: false, error: `${label}: duplicate id ${s.id}.` };
    if (!str(s.text, PROFILE_LIMITS.statementChars)) return { ok: false, error: `${label}: statement is empty or too long.` };
    if (!SOURCE_TYPES.includes(s.sourceType as EvidenceSourceType)) return { ok: false, error: `${label}: unknown source.` };
    if (!optStr(s.sourceDetail, PROFILE_LIMITS.detailChars) || !optStr(s.sourceExcerpt, PROFILE_LIMITS.excerptChars)) return { ok: false, error: `${label}: invalid provenance.` };
    if (!dateOrNull(s.addedAt ?? null)) return { ok: false, error: `${label}: invalid date.` };
    ids.add(s.id);
    out.push({
      id: s.id,
      text: s.text,
      sourceType: s.sourceType as EvidenceSourceType,
      ...(s.sourceDetail ? { sourceDetail: s.sourceDetail } : {}),
      ...(s.sourceExcerpt ? { sourceExcerpt: s.sourceExcerpt } : {}),
      addedAt: s.addedAt ?? null,
    });
  }
  return { ok: true, value: out };
}

function project(raw: unknown, ids: Set<string>): Result<EvidenceProject> {
  const p = raw as Partial<EvidenceProject>;
  if (!p || typeof p !== "object" || !str(p.id, 120) || !ID.test(p.id)) return { ok: false, error: "Project has an invalid id." };
  if (!str(p.name, PROFILE_LIMITS.nameChars)) return { ok: false, error: `Project ${p.id}: name is empty or too long.` };
  if (!str(p.product, PROFILE_LIMITS.productChars, true)) return { ok: false, error: `Project ${p.id}: description too long.` };
  const evidence = statements(p.evidence, `${p.name} evidence`, ids);
  if (!evidence.ok) return evidence;
  const outcomes = statements(p.outcomes, `${p.name} outcomes`, ids);
  if (!outcomes.ok) return outcomes;
  if (evidence.value.length === 0) return { ok: false, error: `${p.name}: a project needs at least one evidence statement.` };
  if (evidence.value.length + outcomes.value.length > PROFILE_LIMITS.statementsPerProject) return { ok: false, error: `${p.name}: too many statements.` };
  const themes = Array.isArray(p.themes) ? p.themes : [];
  if (themes.length > PROFILE_LIMITS.themes || !themes.every((t) => str(t, PROFILE_LIMITS.themeChars))) return { ok: false, error: `${p.name}: invalid themes.` };
  if (!SOURCE_TYPES.includes(p.originSourceType as EvidenceSourceType)) return { ok: false, error: `${p.name}: unknown origin.` };
  return {
    ok: true,
    value: { id: p.id, name: p.name, product: p.product ?? "", evidence: evidence.value, outcomes: outcomes.value, themes, originSourceType: p.originSourceType as EvidenceSourceType },
  };
}

function cvSource(v: unknown): Result<CvSource | null> {
  if (v === null || v === undefined) return { ok: true, value: null };
  const c = v as Partial<CvSource>;
  if (!str(c.label, 200) || !str(c.version, 80) || !optStr(c.fileName, 200) || !dateOrNull(c.updatedAt ?? null)) return { ok: false, error: "Invalid CV source (needs label, version, updatedAt)." };
  return { ok: true, value: { label: c.label, version: c.version, ...(c.fileName ? { fileName: c.fileName } : {}), updatedAt: c.updatedAt ?? null } };
}

function portfolios(v: unknown): Result<PortfolioSource[]> {
  if (v === undefined) return { ok: true, value: [] };
  if (!Array.isArray(v) || v.length > PROFILE_LIMITS.portfolios) return { ok: false, error: "Invalid portfolios list." };
  const out: PortfolioSource[] = [];
  for (const raw of v) {
    const p = raw as Partial<PortfolioSource>;
    if (!p || !httpsUrl(p.url) || !optStr(p.label, 120) || !dateOrNull(p.addedAt ?? null) || !Array.isArray(p.pages ?? [])) return { ok: false, error: "Portfolio entries need an https:// url." };
    if (out.some((o) => o.url === p.url)) return { ok: false, error: `Duplicate portfolio ${p.url}.` };
    const pages = (p.pages ?? []).slice(0, PROFILE_LIMITS.pagesPerPortfolio);
    if (!pages.every((pg) => pg && httpsUrl(pg.url) && str(pg.title, 200) && dateOrNull(pg.importedAt ?? null))) return { ok: false, error: `Invalid page in portfolio ${p.url}.` };
    out.push({ url: p.url, ...(p.label ? { label: p.label } : {}), addedAt: p.addedAt ?? null, pages: pages.map((pg) => ({ url: pg.url, title: pg.title, importedAt: pg.importedAt ?? null })) });
  }
  return { ok: true, value: out };
}

export function validateOwnerProfile(raw: unknown): Result<OwnerProfile> {
  const r = raw as Partial<OwnerProfile>;
  if (!r || typeof r !== "object" || r.version !== 2) return { ok: false, error: "owner-profile.json must have version 2." };
  if (!Array.isArray(r.projects) || r.projects.length === 0 || r.projects.length > PROFILE_LIMITS.projects) return { ok: false, error: "A profile needs between 1 and 40 projects." };
  const ids = new Set<string>();
  const projectIds = new Set<string>();
  const projects: EvidenceProject[] = [];
  for (const raw of r.projects) {
    const p = project(raw, ids);
    if (!p.ok) return p;
    if (projectIds.has(p.value.id)) return { ok: false, error: `Duplicate project id ${p.value.id}.` };
    projectIds.add(p.value.id);
    projects.push(p.value);
  }
  const cv = cvSource(r.sources?.cv);
  if (!cv.ok) return cv;
  const pf = portfolios(r.sources?.portfolios);
  if (!pf.ok) return pf;
  if (!dateOrNull(r.updatedAt ?? null)) return { ok: false, error: "Invalid updatedAt." };
  return { ok: true, value: { version: 2, updatedAt: r.updatedAt ?? null, sources: { cv: cv.value, portfolios: pf.value }, projects } };
}

/** The generated analyses: structure only — the matcher's own validators re-check every reference. */
export function validateOwnerAnalyses(raw: unknown): Result<OwnerAnalyses> {
  const r = raw as Partial<OwnerAnalyses>;
  if (!r || typeof r !== "object" || r.version !== 1 || !Array.isArray(r.analyses)) return { ok: false, error: "owner-analyses.json must have version 1 and an analyses list." };
  const seen = new Set<string>();
  for (const a of r.analyses as Partial<OwnerAnalysis>[]) {
    if (!a || typeof a.projectId !== "string" || !Array.isArray(a.capabilities) || typeof a.statementsFingerprint !== "string") return { ok: false, error: "Each analysis needs projectId, capabilities and statementsFingerprint." };
    if (seen.has(a.projectId)) return { ok: false, error: `Duplicate analysis for ${a.projectId}.` };
    seen.add(a.projectId);
  }
  return { ok: true, value: { version: 1, generatedAt: dateOrNull(r.generatedAt ?? null) ? (r.generatedAt ?? null) : null, analyses: r.analyses as OwnerAnalysis[] } };
}
