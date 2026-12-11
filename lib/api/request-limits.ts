import { PrepareAnswerRequest } from "@/lib/application-prep/types";

/**
 * Deterministic input limits for the two public endpoints that make paid AI calls. Oversized or
 * malformed input is rejected with a controlled error — never silently truncated, since cutting a
 * question or a requirement list would change what the model is asked. Rate limiting and spend caps
 * live at the platform level (Vercel firewall, OpenAI project budget), not here.
 */

export type Parsed<T> = { ok: true; value: T } | { ok: false; status: 400 | 413; error: string };

const fail = (status: 400 | 413, error: string): { ok: false; status: 400 | 413; error: string } => ({ ok: false, status, error });

function parseJson(raw: string, maxChars: number): Parsed<Record<string, unknown>> {
  if (raw.length > maxChars) return fail(413, "This request is too large.");
  try {
    const body: unknown = JSON.parse(raw);
    if (!body || typeof body !== "object" || Array.isArray(body)) return fail(400, "Invalid request body.");
    return { ok: true, value: body as Record<string, unknown> };
  } catch {
    return fail(400, "Invalid request body.");
  }
}

// ── /api/opportunities/intelligence ─────────────────────────────────────────────────────────────

/** The client sends only an id; the server analyses its own copy of the listing (lib/jobs/listed-opportunity.ts). */
export const INTELLIGENCE_LIMITS = { bodyChars: 4_000, idChars: 300 } as const;

/** `provider:board:job` for the four supported providers. Anything else (incl. Adzuna) is refused before any fetch. */
const SUPPORTED_ID = /^(greenhouse|ashby|lever|workable):[A-Za-z0-9._-]+:[A-Za-z0-9._-]+$/;

export function parseIntelligenceRequest(raw: string): Parsed<{ id: string }> {
  const body = parseJson(raw, INTELLIGENCE_LIMITS.bodyChars);
  if (!body.ok) return body;
  const id = body.value.id;
  if (typeof id !== "string" || !id) return fail(400, "Request must include an opportunity id.");
  if (id.length > INTELLIGENCE_LIMITS.idChars) return fail(400, "Invalid opportunity id.");
  if (!SUPPORTED_ID.test(id)) return fail(400, "Aora can only analyse roles from the employer job boards it supports.");
  return { ok: true, value: { id } };
}

// ── /api/applications/prepare-answer ────────────────────────────────────────────────────────────

/** Comfortably above real use (a role has ~5–25 requirements; each matched evidence line is a sentence). */
export const PREPARE_ANSWER_LIMITS = {
  bodyChars: 64_000,
  questionChars: 2_000,
  titleChars: 300,
  companyChars: 200,
  requirementItems: 60,
  requirementChars: 1_000,
  evidenceItems: 200,
  evidenceChars: 1_000,
  themeItems: 30,
  themeChars: 100,
} as const;

function stringList(v: unknown, maxItems: number, maxChars: number, label: string): Parsed<string[]> {
  if (v === undefined || v === null) return { ok: true, value: [] };
  if (!Array.isArray(v) || !v.every((s) => typeof s === "string")) return fail(400, `Invalid ${label}.`);
  if (v.length > maxItems || v.some((s: string) => s.length > maxChars)) return fail(413, `Too many or too long ${label}.`);
  return { ok: true, value: v as string[] };
}

export function parsePrepareAnswerRequest(raw: string): Parsed<PrepareAnswerRequest> {
  const L = PREPARE_ANSWER_LIMITS;
  const body = parseJson(raw, L.bodyChars);
  if (!body.ok) return body;
  const b = body.value;

  if (typeof b.question !== "string" || !b.question.trim()) return fail(400, "A question is required.");
  if (b.question.length > L.questionChars) return fail(413, `Keep the question under ${L.questionChars.toLocaleString("en-GB")} characters.`);
  if (b.opportunityTitle != null && (typeof b.opportunityTitle !== "string" || b.opportunityTitle.length > L.titleChars)) return fail(400, "Invalid role title.");
  if (b.opportunityCompany != null && (typeof b.opportunityCompany !== "string" || b.opportunityCompany.length > L.companyChars)) return fail(400, "Invalid company name.");

  const requirements = stringList(b.requirementSummaries, L.requirementItems, L.requirementChars, "requirements");
  if (!requirements.ok) return requirements;
  const evidence = stringList(b.evidenceSnippets, L.evidenceItems, L.evidenceChars, "evidence");
  if (!evidence.ok) return evidence;
  const themes = stringList(b.interestedThemes, L.themeItems, L.themeChars, "interests");
  if (!themes.ok) return themes;

  return {
    ok: true,
    value: {
      question: b.question,
      opportunityTitle: typeof b.opportunityTitle === "string" && b.opportunityTitle ? b.opportunityTitle : "this role",
      opportunityCompany: typeof b.opportunityCompany === "string" ? b.opportunityCompany : null,
      requirementSummaries: requirements.value,
      evidenceSnippets: evidence.value,
      interestedThemes: themes.value,
    },
  };
}
