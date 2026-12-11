import { Opportunity } from "@/lib/types";
import { openAiAnalyzer, runOpenAiAnalysis, toOpportunityAnalysis } from "@/lib/analysis/providers/openai-analyzer";
import { experienceProfile, profileAnalyses, profileProjects } from "@/lib/experience/profile";
import { runMatch, toEvidenceMatchSet } from "@/lib/evidence-matching/providers/openai-matcher";
import { MatchSupportingEvidence } from "@/lib/evidence-matching/types";
import { enrichOpportunity } from "@/lib/enrichment/enrich-opportunity";
import { fingerprintSourceText } from "@/lib/enrichment/fingerprint";
import { EvidenceItemPayload, OpportunityIntelligencePayload } from "./types";
import { buildIntelligenceCacheKey, getCachedIntelligence, setCachedIntelligence } from "./cache";

/**
 * Looks up the literal text of an evidence/outcome reference against the real, frozen candidate
 * data — never trusts the matcher's own wording. Returns null if the reference doesn't resolve,
 * so the caller can drop it rather than ever show a fabricated statement.
 */
function resolveEvidenceReference(ref: MatchSupportingEvidence): EvidenceItemPayload | null {
  const project = profileProjects.find((p) => p.id === ref.projectId);
  if (!project) return null;

  const statement = ref.type === "evidence" ? project.evidence.find((e) => e.id === ref.id) : project.outcomes.find((o) => o.id === ref.id);
  if (!statement) return null;

  return { id: statement.id, type: ref.type, projectId: project.id, projectName: project.name, text: statement.text };
}

/**
 * Builds the drawer's client-safe payload for one opportunity: job-source enrichment (Stage 21,
 * lib/enrichment/ — best-effort, always falls back to the Adzuna snippet on any failure) feeds
 * Analyzer V3 (unmodified) +, where the role is matchable, full-library Matcher V2 (unmodified).
 * As of Stage 16, the relationship tier the matcher returns is passed through as a plain label
 * (see RequirementEvidencePayload) so the UI can preserve its real nuance — but it still never
 * gates which evidence is shown (that stays purely "does a valid supportingEvidence reference
 * exist," per Stage 10A).
 *
 * Caching lives here (not in the route) because the cache key needs the enriched source text's
 * own fingerprint (see lib/opportunity-intelligence/cache.ts) — computing that requires having
 * already run enrichment, which this function does anyway as its first step.
 */
export async function buildOpportunityIntelligence(opportunity: Opportunity): Promise<OpportunityIntelligencePayload> {
  const sourceText = await enrichOpportunity(opportunity);

  // The profile version is part of the key: after the demo profile changes, no cached match against the old experience is served.
  const analyzerVersion = `${openAiAnalyzer.modelUsed}:${openAiAnalyzer.promptVersion}:profile-${experienceProfile.contentVersion}`;
  const cacheKey = buildIntelligenceCacheKey(opportunity.id, analyzerVersion, fingerprintSourceText(sourceText.text));
  const cached = getCachedIntelligence(cacheKey);
  if (cached) return cached;

  const { result: analysisResult } = await runOpenAiAnalysis(opportunity, sourceText.text);
  const opportunityAnalysis = toOpportunityAnalysis(opportunity, analysisResult, {
    sourceText: sourceText.text,
    // "full" only once enrichment's own acceptance checks passed (see lib/enrichment/acceptance.ts)
    // — anything else (including the defensive "unknown" case) stays the safe, existing "partial".
    analysisCoverage: sourceText.completeness === "full" ? "full" : "partial",
  });

  const sponsorship = { status: opportunityAnalysis.sponsorshipMention.status, evidence: opportunityAnalysis.sponsorshipMention.evidence ?? null };

  const classification = opportunityAnalysis.roleClassification.value;
  if (classification === "not_relevant" || classification === "uncertain") {
    const payload: OpportunityIntelligencePayload = {
      status: "unavailable",
      reason: classification,
      analysisCoverage: opportunityAnalysis.analysisCoverage,
      sponsorship,
    };
    setCachedIntelligence(cacheKey, payload);
    return payload;
  }

  const { result: matchResult } = await runMatch(opportunityAnalysis, profileAnalyses);
  const matchSet = toEvidenceMatchSet(opportunityAnalysis, profileAnalyses, matchResult);

  // Never resolve a reference the matcher's own validator flagged as invalid/unsupported —
  // false-positive evidence is worse than an occasional omission.
  const badRefKeys = new Set(
    [...matchSet.validation.invalidSupportingEvidence, ...matchSet.validation.unsupportedSupportingEvidence].map(
      (ref) => `${ref.projectId}:${ref.type}:${ref.id}`
    )
  );

  const matchByRequirementId = new Map(matchSet.matches.map((m) => [m.requirementId, m]));

  const requirements = opportunityAnalysis.requirements.map((requirement) => {
    const match = matchByRequirementId.get(requirement.id);
    const seen = new Set<string>();
    const evidence: EvidenceItemPayload[] = [];

    // Visibility of individual evidence items is still decided purely by whether a valid
    // supportingEvidence reference exists (Stage 10A) — the relationship tier below is read
    // through as a label only, never used to gate which evidence gets shown.
    for (const ref of match?.supportingEvidence ?? []) {
      const key = `${ref.projectId}:${ref.type}:${ref.id}`;
      if (badRefKeys.has(key) || seen.has(key)) continue;
      seen.add(key);

      const resolved = resolveEvidenceReference(ref);
      if (resolved) evidence.push(resolved);
    }

    return { id: requirement.id, summary: requirement.summary, relationship: match?.relationship ?? null, evidence };
  });

  const roleContext = opportunityAnalysis.roleContext.map((item) => ({ aspect: item.aspect, summary: item.summary }));

  const payload: OpportunityIntelligencePayload = {
    status: "available",
    analysisCoverage: opportunityAnalysis.analysisCoverage,
    requirements,
    roleContext,
    sponsorship,
  };
  setCachedIntelligence(cacheKey, payload);
  return payload;
}
