import { SponsorshipPayload } from "@/lib/opportunity-intelligence/types";

export const SPONSORSHIP_COPY: Record<SponsorshipPayload["status"], string> = {
  confirmed: "This listing states that sponsorship is available.",
  unavailable: "This listing states that sponsorship is not available.",
  not_stated: "This listing doesn't mention sponsorship.",
};

/** Heading + one factual sentence, with the listing's own words quoted when it stated something. */
export function SponsorshipNote({ sponsorship }: { sponsorship: SponsorshipPayload }) {
  return (
    <div>
      <h3 className="text-item font-semibold text-ink">Sponsorship</h3>
      <p className="mt-1 text-body text-ink-secondary">{SPONSORSHIP_COPY[sponsorship.status]}</p>
      {sponsorship.evidence && <p className="mt-1 text-meta text-ink-tertiary">&ldquo;{sponsorship.evidence}&rdquo;</p>}
    </div>
  );
}
