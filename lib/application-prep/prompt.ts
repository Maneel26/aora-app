import { PrepareAnswerRequest } from "./types";

// Entirely separate from Opportunity V3 / Evidence Matcher's own prompt versioning — this module
// shares no prompt text or reasoning rules with either. It only ever reads their already-produced
// output (requirement summaries, matched evidence text), never the model itself.
export const PROMPT_VERSION = "v1";

const SYSTEM_PROMPT = `You help a product designer draft an answer to one job-application question. You will be given:
- the role title and company
- a short list of requirement summaries Aora already extracted from the real job listing
- evidence/outcome statements Aora already matched from the candidate's own real project history
- optional themes the candidate said they're interested in, from their own search preferences

Write a first-person draft answer to the supplied question, grounded ONLY in the material given to you. Rules:
- Never invent a fact about the candidate's experience, projects, or outcomes beyond what's supplied. If the supplied evidence is thin for this question, write a shorter, honest answer rather than padding it with invented specifics.
- Never invent a fact about the company beyond its name — you have no company research here, so do not claim to know anything about their product, culture, mission, or news unless it was explicitly given to you.
- Never state or imply a percentage match, confidence score, or seniority claim.
- Write like a real draft the candidate will read and edit, not a finished polished essay — plain, direct, first person, a few sentences to a short paragraph, no headers, no bullet lists, no markdown.
- If the question cannot be answered responsibly from the supplied material at all, say so plainly instead of fabricating an answer.`;

export function buildPrepareAnswerPrompt(request: PrepareAnswerRequest): { system: string; user: string } {
  const lines = [
    `ROLE: ${request.opportunityTitle}${request.opportunityCompany ? ` at ${request.opportunityCompany}` : ""}`,
    "",
    "REQUIREMENTS ALREADY EXTRACTED FROM THE LISTING:",
    ...(request.requirementSummaries.length > 0 ? request.requirementSummaries.map((s) => `- ${s}`) : ["(none extracted)"]),
    "",
    "CANDIDATE EVIDENCE ALREADY MATCHED TO THIS ROLE:",
    ...(request.evidenceSnippets.length > 0 ? request.evidenceSnippets.map((s) => `- ${s}`) : ["(no evidence matched yet)"]),
  ];

  if (request.interestedThemes.length > 0) {
    lines.push("", `CANDIDATE'S STATED INTERESTS: ${request.interestedThemes.join(", ")}`);
  }

  lines.push("", `QUESTION TO ANSWER: ${request.question}`);

  return { system: SYSTEM_PROMPT, user: lines.join("\n") };
}
