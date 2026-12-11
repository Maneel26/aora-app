import { OpportunityRecord } from "@/lib/applications/types";
import { APPLICATION_STAGE_LABEL, ApplicationStage, applicationStage } from "@/lib/applications/destination";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "29 Sep 2026" — the full date, for application history. */
export function formatFullDate(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** When the record reached its current stage. */
export function stageDate(record: OpportunityRecord): string | null {
  const stage = applicationStage(record) ?? "interested";
  return stage === "applied" ? record.appliedAt : stage === "application_opened" ? record.applicationOpenedAt : record.interestedAt;
}

// Interested is the neutral resting state; opened/applied are progress the user made — indigo.
const STAGE_CLASS: Record<ApplicationStage, string> = {
  interested: "bg-paper-selected text-ink-secondary",
  application_opened: "bg-accent-soft text-accent-strong",
  applied: "bg-accent-soft text-accent-strong",
};

/** Keyed by stage, so a change (Interested → Applied) replays its entrance; Applied draws its check. */
export function StageTag({ stage, className = "" }: { stage: ApplicationStage; className?: string }) {
  return (
    <span key={stage} className={`aora-fade-in inline-flex h-6 items-center gap-1 rounded-[6px] px-2 text-label font-medium ${STAGE_CLASS[stage]} ${className}`}>
      {stage === "applied" && (
        <svg viewBox="0 0 12 12" width="11" height="11" fill="none" aria-hidden="true">
          <path d="M2.5 6.2 L5 8.6 L9.5 3.6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="aora-draw" style={{ ["--aora-dash" as string]: 12 }} />
        </svg>
      )}
      {APPLICATION_STAGE_LABEL[stage]}
    </span>
  );
}
