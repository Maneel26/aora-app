import { RequirementEvidencePayload } from "@/lib/opportunity-intelligence/types";
import { RequirementThread } from "./RequirementThread";
import { reveal } from "./useArrivalReveal";

/** The drawer's requirement → evidence → outcome annotations, separated by 1px rules — no per-item containers. */
/** `revealFrom`: when a result has just arrived, the reveal step of the first thread (Stage 46D); null otherwise. */
export function RequirementsSection({ requirements, revealFrom = null }: { requirements: RequirementEvidencePayload[]; revealFrom?: number | null }) {
  if (requirements.length === 0) {
    return <p className="text-body text-ink-tertiary">The available listing excerpt didn&apos;t contain enough detail for Aora to extract specific requirements.</p>;
  }

  return (
    <div className="divide-y divide-hairline">
      {requirements.map((requirement, i) => {
        const r = reveal(revealFrom !== null, (revealFrom ?? 0) + i);
        return (
          <div key={requirement.id} className={r.className || undefined} style={r.style}>
            <RequirementThread requirement={requirement} index={i} />
          </div>
        );
      })}
    </div>
  );
}
