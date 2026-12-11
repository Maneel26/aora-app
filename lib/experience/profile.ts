import rawProfile from "./owner-profile.json";
import rawAnalyses from "./owner-analyses.json";
import { initialProjects } from "@/lib/experience-data";
import { seedExperienceAnalyses } from "@/lib/experience-analysis/seed-data";
import { projectFingerprint } from "./fingerprint";
import { ExperienceProfile, OwnerAnalyses, OwnerProfile } from "./types";
import { validateOwnerAnalyses, validateOwnerProfile } from "./validate-profile";

/**
 * The active experience for Aora V1 — Emmanuel's owner-managed profile: owner-profile.json (source
 * of truth) + owner-analyses.json (generated). Read-only at runtime. If either file ever fails
 * validation, Aora falls back to the original seed baseline (lib/experience-data.ts +
 * lib/experience-analysis/seed-data.ts) rather than breaking.
 */
export function combineProfile(profile: OwnerProfile, analyses: OwnerAnalyses): ExperienceProfile {
  const ids = new Set(profile.projects.map((p) => p.id));
  return {
    ...profile,
    analyses: analyses.analyses.filter((a) => ids.has(a.projectId)),
    contentVersion: `${profile.updatedAt ?? "base"}|${analyses.generatedAt ?? "base"}`,
  };
}

const SEED_PLACEHOLDER_DATE = "2026-01-01T00:00:00.000Z";

function seedBaseline(): ExperienceProfile {
  const projects = initialProjects.map((p) => ({
    ...p,
    evidence: p.evidence.map((s) => ({ ...s, addedAt: s.addedAt === SEED_PLACEHOLDER_DATE ? null : s.addedAt })),
    outcomes: p.outcomes.map((s) => ({ ...s, addedAt: s.addedAt === SEED_PLACEHOLDER_DATE ? null : s.addedAt })),
  }));
  return combineProfile(
    { version: 2, updatedAt: null, sources: { cv: null, portfolios: [] }, projects },
    { version: 1, generatedAt: null, analyses: seedExperienceAnalyses.map((a) => ({ ...a, statementsFingerprint: projectFingerprint(initialProjects.find((p) => p.id === a.projectId)!) })) }
  );
}

function load(): ExperienceProfile {
  const profile = validateOwnerProfile(rawProfile);
  const analyses = validateOwnerAnalyses(rawAnalyses);
  if (profile.ok && analyses.ok) return combineProfile(profile.value, analyses.value);
  console.error(`[experience] owner files are invalid (${!profile.ok ? profile.error : !analyses.ok ? analyses.error : ""}) — using the seed baseline.`);
  return seedBaseline();
}

export const experienceProfile: ExperienceProfile = load();
export const profileProjects = experienceProfile.projects;
export const profileAnalyses = experienceProfile.analyses;
