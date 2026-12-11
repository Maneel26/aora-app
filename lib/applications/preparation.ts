import { EvidenceItemPayload, RequirementEvidencePayload } from "@/lib/opportunity-intelligence/types";
import { MatchRelationship } from "@/lib/evidence-matching/types";
import { EvidenceProject } from "@/lib/experience-types";

const RELATIONSHIP_RANK: Record<MatchRelationship, number> = { direct: 3, related: 2, limited: 1, none: 0 };

export interface ProjectRelevance {
  projectId: string;
  projectName: string;
  /** The strongest relationship tier any requirement cited this project under. */
  bestRelationship: MatchRelationship;
  requirementCount: number;
  evidence: EvidenceItemPayload[];
}

/**
 * Pure data reorganization of what the matcher already produced — no new AI call, no new judgement.
 * Groups the opportunity's already-matched evidence by candidate project. The sort (most-connected
 * project first) is for scanability only — nothing downstream should read it as Aora ranking which
 * project is "better" (Stage 23 correction: the old CV view did exactly that, and it shouldn't).
 */
export function summarizeProjectRelevance(requirements: RequirementEvidencePayload[]): ProjectRelevance[] {
  const byProject = new Map<string, ProjectRelevance>();

  for (const requirement of requirements) {
    const relationship = requirement.relationship ?? "none";
    if (requirement.evidence.length === 0) continue;

    const citedProjectIds = new Set<string>();
    for (const item of requirement.evidence) {
      citedProjectIds.add(item.projectId);
      const existing = byProject.get(item.projectId);
      if (!existing) {
        byProject.set(item.projectId, {
          projectId: item.projectId,
          projectName: item.projectName,
          bestRelationship: relationship,
          requirementCount: 0,
          evidence: [item],
        });
      } else if (!existing.evidence.some((e) => e.id === item.id && e.type === item.type)) {
        existing.evidence.push(item);
        if (RELATIONSHIP_RANK[relationship] > RELATIONSHIP_RANK[existing.bestRelationship]) {
          existing.bestRelationship = relationship;
        }
      }
    }
    for (const projectId of citedProjectIds) {
      const entry = byProject.get(projectId);
      if (entry) entry.requirementCount += 1;
    }
  }

  return [...byProject.values()].sort((a, b) => RELATIONSHIP_RANK[b.bestRelationship] - RELATIONSHIP_RANK[a.bestRelationship] || b.requirementCount - a.requirementCount);
}

export interface RelevantExperience {
  relevant: ProjectRelevance[];
  /** Candidate projects genuinely uncited for this opportunity — a factual match/no-match fact, not a ranking. */
  notCited: EvidenceProject[];
}

/**
 * "Which of my existing experience is relevant to this role" — factual coverage only (Stage 23):
 * no LEAD WITH bucket, no declared winner, no ordering implying priority beyond scan order. The
 * user decides what to emphasise; Aora only reports what's actually matched.
 */
export function buildRelevantExperience(requirements: RequirementEvidencePayload[], allProjects: EvidenceProject[]): RelevantExperience {
  const relevant = summarizeProjectRelevance(requirements);
  const citedIds = new Set(relevant.map((r) => r.projectId));
  return { relevant, notCited: allProjects.filter((p) => !citedIds.has(p.id)) };
}

const STORY_TIERS = new Set<MatchRelationship>(["direct", "related"]);

export interface ExperienceStory {
  projectId: string;
  projectName: string;
  /** The project's own one-line description from the experience library — never generated. */
  context: string | null;
  /** Evidence statements (what the user did) cited for this role, de-duplicated, in first-cited order. */
  actions: EvidenceItemPayload[];
  /** Outcome statements cited for this role — only real recorded outcomes; empty when none were matched. */
  outcomes: EvidenceItemPayload[];
  /** The listing's requirements this story was matched to — secondary references, listing order. */
  requirements: { id: string; summary: string }[];
}

/**
 * Interview preparation, story-first (Stage 36): the evidence already matched to this role, regrouped
 * around each project so one story can answer several questions. Built only from direct/related
 * matches (limited/none isn't a strong enough basis for an interview story — same rule as before).
 * Pure regrouping: no STAR narrative, no inferred actions, no invented outcomes.
 */
export function buildExperienceStories(requirements: RequirementEvidencePayload[], allProjects: EvidenceProject[]): ExperienceStory[] {
  const stories = new Map<string, ExperienceStory>();
  for (const r of requirements) {
    if (!STORY_TIERS.has((r.relationship ?? "none") as MatchRelationship)) continue;
    for (const item of r.evidence) {
      let story = stories.get(item.projectId);
      if (!story) {
        story = {
          projectId: item.projectId,
          projectName: item.projectName,
          context: allProjects.find((p) => p.id === item.projectId)?.product ?? null,
          actions: [],
          outcomes: [],
          requirements: [],
        };
        stories.set(item.projectId, story);
      }
      const bucket = item.type === "outcome" ? story.outcomes : story.actions;
      if (!bucket.some((e) => e.id === item.id)) bucket.push(item);
      if (!story.requirements.some((q) => q.id === r.id)) story.requirements.push({ id: r.id, summary: r.summary });
    }
  }
  return [...stories.values()].sort((a, b) => b.requirements.length - a.requirements.length);
}

/**
 * "Things to prepare for": requirements with no supporting evidence first, then limited evidence,
 * each group in the listing's own order. No importance is inferred — the payload doesn't carry it.
 */
export function thingsToPrepare(requirements: RequirementEvidencePayload[]): RequirementEvidencePayload[] {
  const none = requirements.filter((r) => (r.relationship ?? "none") === "none" || r.evidence.length === 0);
  const limited = requirements.filter((r) => r.relationship === "limited" && r.evidence.length > 0);
  return [...none, ...limited];
}

/** Each cited item's strongest tier for this role — to order a project's evidence strongest-first. */
export function strongestFirst(requirements: RequirementEvidencePayload[], items: EvidenceItemPayload[]): EvidenceItemPayload[] {
  const rank = new Map<string, number>();
  for (const r of requirements) {
    const tier = RELATIONSHIP_RANK[r.relationship ?? "none"];
    for (const item of r.evidence) rank.set(item.id, Math.max(rank.get(item.id) ?? 0, tier));
  }
  return [...items].sort((a, b) => (rank.get(b.id) ?? 0) - (rank.get(a.id) ?? 0));
}

/**
 * The project capabilities (labels from the frozen ExperienceAnalysis) whose own supporting
 * evidence was matched to this role — an intersection of existing ids, no new judgement.
 */
export function relevantCapabilities(
  projectId: string,
  citedItems: EvidenceItemPayload[],
  analyses: { projectId: string; capabilities: { label: string; supportingEvidence: { type: string; id: string }[] }[] }[]
): string[] {
  const cited = new Set(citedItems.map((i) => `${i.type}:${i.id}`));
  const analysis = analyses.find((a) => a.projectId === projectId);
  if (!analysis) return [];
  return analysis.capabilities.filter((c) => c.supportingEvidence.some((ref) => cited.has(`${ref.type}:${ref.id}`))).map((c) => c.label);
}

// A number with optional currency/sign and an optional %, +, or k/m/bn suffix — e.g. "17%", "131+", "15,500+", "₦1.4B".
const FIGURE = /[+-]?[£$€₦]?\d[\d,]*(?:\.\d+)?(?:%|\+|[kKmMbB]n?\b)?/g;
const DURATION_AFTER = /^\s*(?:days?|weeks?|months?|years?|hours?|minutes?)\b/i;

/**
 * The headline figures in an outcome statement, lifted verbatim from the user's own text (never
 * computed, never rephrased) — numbers that are followed by a unit of time ("64 days") are durations,
 * not results, and are skipped. At most two.
 */
export function outcomeFigures(text: string): string[] {
  const figures: string[] = [];
  for (const match of text.matchAll(FIGURE)) {
    const after = text.slice((match.index ?? 0) + match[0].length);
    if (DURATION_AFTER.test(after)) continue;
    if (!/[%+]|[£$€₦]|[kKmMbB]n?$|\d{2,}/.test(match[0])) continue; // skip bare single digits
    figures.push(match[0]);
    if (figures.length === 2) break;
  }
  return figures;
}
