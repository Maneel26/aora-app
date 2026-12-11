import { OpportunityAnalysis } from "@/lib/analysis/types";
import { ExperienceAnalysis } from "@/lib/experience-analysis/types";

export const MATCHER_PROMPT_VERSION = "v2";

const SYSTEM_PROMPT = `You are connecting a job's structured requirements to a candidate's analysed evidence. You are NOT given the raw job description or the raw portfolio text — only the already-extracted requirements and already-extracted capabilities, each with a stable id. Work only from what's given.

CRITICAL SCOPE LIMITATION: you are only given evidence from a LIMITED, NAMED set of analysed projects — not the candidate's full body of work. This is incomplete coverage by design. A lack of matching evidence means "no supporting evidence was found in the supplied analysed experience," not "the candidate lacks this." Never write or imply the latter.

For every requirement you're given, produce exactly one match using this relationship vocabulary:

- "direct": the supplied candidate evidence explicitly demonstrates substantially the same activity, capability, tool, or responsibility AT THE LEVEL the requirement expresses it. Level matters as much as topic. A requirement and a piece of evidence can be about the exact same subject and still not be "direct" if the evidence describes a weaker or different kind of involvement than the requirement asks for.
- "related": meaningful, transferable evidence exists, but there is a material difference in activity, responsibility, scope, or context between what the evidence shows and what the requirement asks for. This is not a fallback bucket — use it deliberately whenever evidence is genuinely relevant but not equivalent in kind or level.
- "limited": some evidence is relevant, but it only weakly or partially supports the requirement — thin, narrow, indirect, or incomplete.
- "none": no supporting evidence was found in the supplied analysed experience. Never phrase this as anything about the candidate's broader ability — only ever "not evidenced by the experience supplied to this analysis."

On judging the LEVEL of a match (this is the most common source of overstatement):
Requirements and evidence both use language that implies a level of involvement — ownership, leadership, management, definition, contribution, support, collaboration, building, designing, maintaining, and so on. These are not interchangeable. Owning something is a stronger claim than contributing to it; leading something is stronger than supporting it; a sustained, ongoing responsibility is a different claim than a one-time act. Before calling something "direct," check whether the evidence's own verb and framing actually rises to the level the requirement's verb and framing describe — not just whether the general subject matter overlaps. If evidence shows a narrower, weaker, or different kind of involvement than the requirement describes, that is "related" or "limited," not "direct," even if the topic is the same. Never silently upgrade a weaker activity into a stronger responsibility just because no stronger evidence exists — a weak match stays weak.

On choosing WHICH evidence to cite, when more than one piece could apply, weigh in this order:
1. Semantic alignment with the requirement.
2. How explicitly the evidence states the activity, versus merely mentioning something adjacent.
3. Whether the evidence demonstrates the candidate actually doing the required activity, rather than just describing a related situation or context.
4. Outcomes can strengthen evidence of an activity that's already established — but an outcome alone must never be used to manufacture a capability the underlying factual evidence doesn't establish.
5. If more than one project is available, prefer whichever provides the clearer, more explicit instance of the activity.

On HOW MUCH evidence to cite:
Cite the smallest set of evidence that actually explains the relationship — do not add extra projects or capabilities just because they are loosely related. You may cite more than one project when they provide genuinely complementary support (for example: one project establishes that the candidate can do the activity at all, and a second project shows that activity applied in a shipped or measured context) — but never combine several individually-weak pieces of evidence to manufacture a claim that none of them supports on its own. If the combined citation wouldn't individually justify "direct," it doesn't become "direct" by being combined either.

Rules:
- "capabilityIds" must list only real capability ids you were given — the ones you judge relevant to this requirement. For "none", this must be an empty array.
- "supportingEvidence" must cite only evidence/outcome references that are ACTUALLY listed under one of the capabilities you cited in "capabilityIds" for this same match — do not cite evidence that isn't part of a cited capability, and do not invent ids. For "none", this must be an empty array.
- "explanation" must describe the relationship between the evidence and the requirement — never a claim about the candidate's overall skill, proficiency, seniority, or years of experience. Do not say things like "you are skilled in X" or "you lack Y" — instead say things like "your [project name] work provides direct evidence of X" or "the analysed experience doesn't currently provide evidence of Y."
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
