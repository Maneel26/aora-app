import { Building2, Globe2, House, Laptop } from "lucide-react";
import { Opportunity, WorkArrangement } from "@/lib/types";

export const WORK_LABEL: Record<WorkArrangement, string> = { Onsite: "On-site", Hybrid: "Hybrid", Remote: "Remote" };
const WORK_ICON: Record<WorkArrangement, typeof Globe2> = { Onsite: Building2, Hybrid: House, Remote: Laptop };

interface Signal {
  key: string;
  label: string;
  icon: typeof Globe2;
  /** The listing's own words, shown on hover. */
  detail?: string;
}

/**
 * Lightweight, strictly factual signals about a listing — each comes from a structured field the
 * source actually supplied, never an inference:
 * - Work arrangement: only when the listing states it.
 * - Sponsorship: the listing explicitly offers or rules it out (never from silence); its sentence
 *   is the hover text.
 */
export function listingSignals(opportunity: Opportunity, { includeWork = true } = {}): Signal[] {
  const signals: Signal[] = [];
  if (includeWork && opportunity.workArrangement)
    signals.push({ key: "work", label: WORK_LABEL[opportunity.workArrangement], icon: WORK_ICON[opportunity.workArrangement] });
  if (opportunity.sponsorshipStatus === "confirmed") signals.push({ key: "sponsor", label: "Sponsorship offered", icon: Globe2, detail: opportunity.sponsorshipEvidence ?? undefined });
  if (opportunity.sponsorshipStatus === "unavailable") signals.push({ key: "sponsor", label: "No sponsorship", icon: Globe2, detail: opportunity.sponsorshipEvidence ?? undefined });
  return signals;
}

/** `size` matches the line the signals sit on: 13px beside the company in a row, 12px in the drawer's status line. */
export function ListingSignals({ opportunity, includeWork = true, size = "meta", className = "" }: { opportunity: Opportunity; includeWork?: boolean; size?: "meta" | "label"; className?: string }) {
  const signals = listingSignals(opportunity, { includeWork });
  if (signals.length === 0) return null;
  return (
    <span className={`inline-flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}>
      {signals.map(({ key, label, icon: Icon, detail }) => (
        <span
          key={key}
          title={detail ? `“${detail}”` : undefined}
          className={`inline-flex items-center gap-1 ${size === "meta" ? "text-meta" : "text-label"} ${
            key === "sponsor" && label === "Sponsorship offered" ? "font-medium text-success" : "text-ink-secondary"
          }`}
        >
          <Icon size={size === "meta" ? 13 : 12} strokeWidth={1.75} className={`shrink-0 ${key === "work" ? "text-ink-tertiary" : ""}`} />
          {label}
        </span>
      ))}
    </span>
  );
}
