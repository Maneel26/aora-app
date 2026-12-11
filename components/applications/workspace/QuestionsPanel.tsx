"use client";

import { useState } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { RequirementEvidencePayload } from "@/lib/opportunity-intelligence/types";
import { PreparationAnswer } from "@/lib/applications/types";
import { Button } from "@/components/ui/Button";
import { PREPARE_ANSWER_LIMITS } from "@/lib/api/request-limits";
import { AnswersIllustration, EmptyState } from "@/components/brand/Illustrations";

interface QuestionsPanelProps {
  opportunityTitle: string;
  opportunityCompany: string | null;
  requirements: RequirementEvidencePayload[];
  interestedThemes: string[];
  answers: PreparationAnswer[];
  onSaveAnswers: (answers: PreparationAnswer[]) => void;
}

type DraftState = { status: "idle" } | { status: "loading" } | { status: "failed"; message?: string };
type CopyTarget = number | "draft";

const FIELD =
  "w-full rounded-control border border-border bg-paper-raised px-3.5 py-3 text-body leading-6 text-ink motion-interactive placeholder:text-ink-tertiary hover:border-border-strong focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15";

/**
 * Application questions (Stage 36) — a focused writing workspace over the same grounded endpoint as
 * before (/api/applications/prepare-answer): drafts come only from this role's extracted requirements
 * and the evidence already matched from the demo experience. Every draft is editable and nothing is
 * saved until you choose to.
 */
export function QuestionsPanel({ opportunityTitle, opportunityCompany, requirements, interestedThemes, answers, onSaveAnswers }: QuestionsPanelProps) {
  const [question, setQuestion] = useState("");
  const [draft, setDraft] = useState<DraftState>({ status: "idle" });
  const [draftAnswer, setDraftAnswer] = useState("");
  const [copied, setCopied] = useState<CopyTarget | null>(null);
  const [copyFailed, setCopyFailed] = useState<CopyTarget | null>(null);

  // Clipboard permission can be denied in real contexts — always handled, with an honest fallback.
  function copy(text: string, target: CopyTarget) {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        setCopyFailed(null);
        setCopied(target);
        setTimeout(() => setCopied((c) => (c === target ? null : c)), 1500);
      })
      .catch(() => setCopyFailed(target));
  }

  async function generate() {
    if (!question.trim()) return;
    setDraft({ status: "loading" });
    try {
      const res = await fetch("/api/applications/prepare-answer", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          opportunityTitle,
          opportunityCompany,
          requirementSummaries: requirements.map((r) => r.summary),
          evidenceSnippets: requirements.flatMap((r) => r.evidence.map((e) => `${e.projectName}: ${e.text}`)),
          interestedThemes,
        }),
      });
      if (!res.ok) {
        // 400/413 carry a short, fixed explanation (e.g. the question is too long) — show it.
        const data: { error?: string } | null = res.status === 400 || res.status === 413 ? await res.json().catch(() => null) : null;
        setDraft({ status: "failed", message: data?.error });
        return;
      }
      const data: { answer: string } = await res.json();
      setDraftAnswer(data.answer);
      setDraft({ status: "idle" });
    } catch {
      setDraft({ status: "failed" });
    }
  }

  function save() {
    if (!question.trim() || !draftAnswer.trim()) return;
    onSaveAnswers([...answers, { question: question.trim(), answer: draftAnswer }]);
    setQuestion("");
    setDraftAnswer("");
  }

  const copyLabel = (target: CopyTarget) =>
    copied === target ? (
      <>
        <Check size={13} strokeWidth={2} /> Copied
      </>
    ) : (
      <>
        <Copy size={13} strokeWidth={1.75} /> Copy
      </>
    );

  return (
    <div className="flex flex-col gap-10">
      <section>
        <label htmlFor="application-question" className="text-heading font-semibold text-ink">
          Application question
        </label>
        <textarea
          id="application-question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          rows={3}
          maxLength={PREPARE_ANSWER_LIMITS.questionChars}
          placeholder="Paste a question from the application form — e.g. Why do you want to work here?"
          className={`mt-2 resize-y ${FIELD}`}
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <Button variant="accent" onClick={generate} disabled={!question.trim() || draft.status === "loading"}>
            {draft.status === "loading" && <Loader2 size={14} strokeWidth={2} className="animate-spin motion-reduce:animate-none" />}
            {draftAnswer ? "Redraft answer" : "Draft answer"}
          </Button>
          <p className="text-meta text-ink-tertiary">Drafted only from this role&apos;s requirements and the evidence matched from the demo experience.</p>
        </div>
        {draft.status === "failed" && <p className="mt-2 text-meta text-ink-secondary">{draft.message ?? "Aora couldn't draft an answer just now — try again."}</p>}

        {draftAnswer && (
          <div className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-meta font-medium text-ink">Your answer</p>
              <div className="flex items-center gap-2">
                <Button variant="ghost" size="sm" onClick={() => copy(draftAnswer, "draft")}>
                  {copyLabel("draft")}
                </Button>
                <Button variant="secondary" size="sm" onClick={save} className="border-border shadow-control">
                  Save answer
                </Button>
              </div>
            </div>
            <textarea value={draftAnswer} onChange={(e) => setDraftAnswer(e.target.value)} rows={8} aria-label="Your answer" className={`mt-2 resize-y ${FIELD}`} />
            <p className="mt-2 text-meta text-ink-tertiary">Review and edit before you use it — it&apos;s a starting point, not a finished answer.</p>
            {copyFailed === "draft" && <p className="mt-1 text-meta text-ink-tertiary">Couldn&apos;t copy — select and copy the text instead.</p>}
          </div>
        )}
      </section>

      <section>
        <h2 className="text-heading font-semibold text-ink">
          Saved answers {answers.length > 0 && <span className="text-meta font-normal text-ink-tertiary tabular-nums">{answers.length}</span>}
        </h2>
        {answers.length === 0 ? (
          <EmptyState illustration={<AnswersIllustration width={120} />} title="No saved answers yet" className="py-6">
            Answers you save for this application appear here.
          </EmptyState>
        ) : (
          <ul className="mt-3 divide-y divide-border border-y border-border">
            {answers.map((a, i) => (
              <li key={i} className="py-4">
                <div className="flex items-start justify-between gap-4">
                  <p className="text-body font-semibold text-ink">{a.question}</p>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button variant="ghost" size="sm" onClick={() => copy(a.answer, i)}>
                      {copyLabel(i)}
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => onSaveAnswers(answers.filter((_, j) => j !== i))} className="text-ink-tertiary">
                      Remove
                    </Button>
                  </div>
                </div>
                <p className="mt-1.5 whitespace-pre-line text-body text-ink-secondary">{a.answer}</p>
                {copyFailed === i && <p className="mt-1 text-meta text-ink-tertiary">Couldn&apos;t copy — select and copy the text instead.</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
