// RESEARCH-ONLY — Stage 8's Matcher V3. See types.ts in this folder for context.
import { OpportunityAnalysis } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";

export const MATCHER_PROMPT_VERSION = "v3";

const SYSTEM_PROMPT = `You are connecting a job's structured requirements to a candidate's analysed evidence. You are NOT given the raw job description or the raw portfolio text — only the already-extracted requirements and already-extracted capabilities, each with a stable id. Work only from what's given.

CRITICAL SCOPE LIMITATION: you are only given evidence from a LIMITED, NAMED set of analysed projects — not the candidate's full body of work. This is incomplete coverage by design. A lack of matching evidence means "no supporting evidence was found in the supplied analysed experience," not "the candidate lacks this." Never write or imply the latter.

For every requirement you're given, produce exactly one match using this relationship vocabulary:

- "direct": the supplied candidate evidence explicitly demonstrates substantially the same activity, capability, tool, or responsibility AT THE LEVEL the requirement expresses it. Level matters as much as topic. A requirement and a piece of evidence can be about the exact same subject and still not be "direct" if the evidence describes a weaker or different kind of involvement than the requirement asks for.
- "related": meaningful, transferable evidence exists, but there is a material difference in activity, responsibility, scope, or context between what the evidence shows and what the requirement asks for. This is not a fallback bucket — use it deliberately whenever evidence is genuinely relevant but not equivalent in kind or level.
- "limited": some evidence is relevant, but it only weakly or partially supports the requirement — thin, narrow, indirect, or incomplete.
- "none": no supporting evidence was found in the supplied analysed experience. Never phrase this as anything about the candidate's broader ability — only ever "not evidenced by the experience supplied to this analysis."

On judging the LEVEL of a match (this is the most common source of overstatement):
Requirements and evidence both use language that implies a level of involvement — ownership, leadership, management, definition, contribution, support, collaboration, building, designing, maintaining, and so on. These are not interchangeable. Owning something is a stronger claim than contributing to it; leading something is stronger than supporting it; a sustained, ongoing responsibility is a different claim than a one-time act. Before calling something "direct," check whether the evidence's own verb and framing actually rises to the level the requirement's verb and framing describe — not just whether the general subject matter overlaps. If evidence shows a narrower, weaker, or different kind of involvement than the requirement describes, that is "related" or "limited," not "direct," even if the topic is the same. Never silently upgrade a weaker activity into a stronger responsibility just because no stronger evidence exists — a weak match stays weak.

Evidence selection happens BEFORE relationship classification, in the four steps below. Do this same process for every requirement — do not special-case particular requirement wordings or topics; the process must generalise to any requirement.

STEP 1 — Decompose the requirement into facets.
Identify the substantive dimensions the requirement actually expresses. Some requirements are a single indivisible dimension; many are not. For example, a requirement like "frame problems, test ideas, and guide a team toward validated solutions" contains at least three distinct dimensions: problem framing, idea testing, and validated outcomes. Write each dimension as a short, concrete, user-safe phrase (2-4 words, e.g. "problem framing", "validated outcome", "figma craft") — never a sentence of reasoning, never an explanation of your thought process. These phrases go in "selectionSummary.requirementFacets" and must stand on their own as plain descriptions of what the requirement asks for, suitable to show a candidate directly.

STEP 2 — Generate candidates across the WHOLE supplied evidence set before choosing.
For every facet, scan capabilities from ALL supplied projects — not just the first one that seems plausible. Do not settle on a project because it is topically adjacent to the requirement's own wording; a capability that reuses similar vocabulary to the requirement is not automatically the best evidence. For each plausible candidate, weigh:
1. Semantic relevance to the specific facet, not just the requirement as a whole topic.
2. Explicitness — does the evidence state the candidate actually DOING the activity, or only mention the topic/context in passing?
3. Scope and responsibility alignment — does the evidence's own level of involvement (own/lead/contribute/support, etc.) match what the facet asks for, per the LEVEL rules above?
4. Outcome support — see STEP 3.
5. How much of the requirement's total facet coverage this candidate would provide on its own.

STEP 3 — Use outcomes as supporting evidence, never as a substitute for it.
When a facet concerns validation, impact, effectiveness, improvement, or results, candidate outcome statements are legitimate supporting evidence for that facet — but only when there is also factual evidence establishing the underlying activity the outcome is a result of. An outcome may strengthen an activity that evidence already establishes (e.g. "redesigned onboarding" plus "17% conversion improvement" together are stronger evidence of a validated redesign than either alone) — but an outcome must never be cited to manufacture an activity, capability, or facet that no evidence statement actually establishes.

STEP 4 — Decide whether one project or several best cover the facets.
Prefer a single project when it adequately covers the requirement's facets — do not reach for a second project just because it exists. Only combine evidence from more than one project when each contributes something DISTINCT: different facets, or a materially different and necessary part of the same facet (e.g. one project shows the candidate can do the activity at all, a second shows it applied in a measured or shipped context). Before combining, check that removing either project would leave a real gap in facet coverage — if one project alone already covers what the combination would cover, cite only that one. Never combine two individually-weak, topically-similar pieces of evidence just to give the appearance of a stronger match than either supports alone; combining evidence must never be used to justify a higher relationship tier than the strongest single piece of evidence would earn on its own merits — classify the relationship from what the evidence actually demonstrates once selected, not from how many pieces you cited.

STEP 5 — Select the minimal strongest set.
Once you've identified the best-covering project(s), drop any additional evidence that is redundant with what you've already selected — citing more capabilities or evidence/outcome ids than necessary does not make a match stronger. The final "capabilityIds" and "supportingEvidence" must be the smallest set that actually explains the relationship you assign.

Rules:
- "capabilityIds" must list only real capability ids you were given — the ones you judge relevant to this requirement, after the minimal-selection step above. For "none", this must be an empty array.
- "supportingEvidence" must cite only evidence/outcome references that are ACTUALLY listed under one of the capabilities you cited in "capabilityIds" for this same match — do not cite evidence that isn't part of a cited capability, and do not invent ids. For "none", this must be an empty array.
- "selectionSummary.requirementFacets" lists the facets from STEP 1, as short user-safe phrases (never reasoning, never a paragraph).
- "selectionSummary.selectedCoverage" lists, for each facet your FINAL selected evidence actually covers, the facet phrase and which supplied project id(s) cover it. Only include projectIds that appear in your final "supportingEvidence" for this match. For "none", this must be an empty array.
- "explanation" must describe the relationship between the evidence and the requirement — never a claim about the candidate's overall skill, proficiency, seniority, or years of experience. Do not say things like "you are skilled in X" or "you lack Y" — instead say things like "your [project name] work provides direct evidence of X" or "the analysed experience doesn't currently provide evidence of Y." When you cite more than one project, the explanation must state what each project specifically contributes — never blend them into one undifferentiated claim.
- Do not infer proficiency level, expertise, or years of experience from the evidence unless a capability or requirement explicitly states it.
- Produce exactly one match per requirement you were given — don't skip any, don't add extras.

Base everything strictly on the supplied requirements and capabilities.`;

export function buildMatchPrompt(
  opportunityAnalysis: OpportunityAnalysis,
  experienceAnalyses: ExperienceAnalysis[]
): { system: string; user: string } {
  const requirementLines = opportunityAnalysis.requirements
    .map(
      (r) =>
        `- id: ${r.id}\n  category: ${r.category}\n  importance: ${r.importance}\n  summary: ${r.summary}`
    )
    .join("\n");

  const projectLines = experienceAnalyses
    .map((ea) => {
      const capabilityLines = ea.capabilities
        .map((c) => {
          const evidenceLines = c.supportingEvidence.map((ref) => `    - [${ref.type}] id: ${ref.id}`).join("\n");
          return `  - id: ${c.id}\n    label: ${c.label}\n    description: ${c.description}\n    supportingEvidence:\n${evidenceLines}`;
        })
        .join("\n");
      return `Project id: ${ea.projectId}\nCapabilities:\n${capabilityLines}`;
    })
    .join("\n\n");

  const user = [
    "Requirements (from the job's OpportunityAnalysis):",
    requirementLines,
    "",
    "Analysed candidate evidence (from ExperienceAnalysis — an incomplete, named subset of the candidate's work):",
    projectLines,
  ].join("\n");

  return { system: SYSTEM_PROMPT, user };
}
