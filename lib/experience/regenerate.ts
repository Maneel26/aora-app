import { EvidenceProject } from "@/lib/experience-types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";
import { openAiExperienceAnalyzer } from "@/lib/experience-analysis/providers/openai-analyzer";
import { projectFingerprint, staleProjectIds } from "./fingerprint";
import { OwnerAnalyses, OwnerProfile } from "./types";

/**
 * Brings owner-analyses in line with owner-profile (local owner tooling only): re-runs the
 * UNCHANGED Experience Analyzer for every project whose content changed or has no analysis, drops
 * analyses of removed projects, and leaves every up-to-date analysis untouched.
 */
export async function regenerateStaleAnalyses(
  profile: OwnerProfile,
  current: OwnerAnalyses,
  analyze: (project: EvidenceProject) => Promise<ExperienceAnalysis> = (p) => openAiExperienceAnalyzer.analyze(p)
): Promise<{ analyses: OwnerAnalyses; regenerated: string[] }> {
  const stale = staleProjectIds(profile.projects, current.analyses);
  const fresh = await Promise.all(
    stale.map(async (id) => {
      const project = profile.projects.find((p) => p.id === id)!;
      return { ...(await analyze(project)), statementsFingerprint: projectFingerprint(project) };
    })
  );
  const ids = new Set(profile.projects.map((p) => p.id));
  const kept = current.analyses.filter((a) => ids.has(a.projectId) && !stale.includes(a.projectId));
  const changed = fresh.length > 0 || kept.length !== current.analyses.length;
  return {
    analyses: {
      version: 1,
      generatedAt: changed ? new Date().toISOString() : current.generatedAt,
      // Keep the profile's project order.
      analyses: profile.projects.map((p) => [...kept, ...fresh].find((a) => a.projectId === p.id)!).filter(Boolean),
    },
    regenerated: stale,
  };
}
