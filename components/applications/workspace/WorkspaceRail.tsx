import { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Banknote, Building2, CalendarDays, ExternalLink, FileCheck2, MapPin, PanelRightOpen, Users } from "lucide-react";
import { OpportunityRecord } from "@/lib/applications/types";
import { SponsorshipPayload } from "@/lib/opportunity-intelligence/types";
import { applicationStage } from "@/lib/applications/destination";
import { formatPostedMonthYear, formatPostedShort, formatSalary, sourceLabel } from "@/lib/format";
import { freshnessOf } from "@/lib/jobs/freshness";
import { SPONSORSHIP_COPY } from "@/components/opportunities/drawer/SponsorshipNote";
import { StageTag, formatFullDate, stageDate } from "./StageTag";

const CHECKABLE = /^(greenhouse|ashby|lever|workable):/;

function Fact({ icon: Icon, label, children }: { icon: typeof MapPin; label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[20px_84px_minmax(0,1fr)] items-start gap-2 py-3">
      <Icon size={16} strokeWidth={1.75} className="mt-0.5 text-ink-tertiary" aria-hidden="true" />
      <dt className="text-label leading-5 text-ink-tertiary">{label}</dt>
      <dd className="min-w-0 text-meta leading-5 text-ink">{children}</dd>
    </div>
  );
}

interface WorkspaceRailProps {
  record: OpportunityRecord;
  sponsorship: SponsorshipPayload | null;
  onOpenDescription: () => void;
}

/**
 * The persistent role context: who, what, where, and what's verifiably true about the listing —
 * one column of labelled facts separated by hairlines. Only facts the record holds; listing status
 * comes only from the provider feed checks.
 */
export function WorkspaceRail({ record, sponsorship, onOpenDescription }: WorkspaceRailProps) {
  const o = record.opportunity;
  const stage = applicationStage(record) ?? "interested";
  const salary = formatSalary(o);
  const listed = record.listingStatus === "listed";
  const longRunning = listed && freshnessOf({ publishedAt: o.createdAt, listed: true }) === "long_running";

  let listing: ReactNode;
  if (record.listingStatus === "no_longer_listed")
    listing = (
      <>
        <span className="inline-flex items-center gap-2 text-ink-secondary">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-border-strong" /> No longer listed
        </span>
        <span className="mt-0.5 block text-label text-ink-tertiary">Kept here with your preparation</span>
      </>
    );
  else if (listed)
    listing = (
      <>
        <span className="inline-flex items-center gap-2 font-medium text-success">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-success" /> Verified open
        </span>
        {record.listingCheckedAt && <span className="mt-0.5 block text-label text-ink-tertiary">Checked {formatFullDate(record.listingCheckedAt)}</span>}
      </>
    );
  else listing = <span className="text-ink-tertiary">{CHECKABLE.test(o.id) ? "Not checked yet" : "Can't be verified for this source"}</span>;

  return (
    <div>
      {/* The top bar's breadcrumb covers this on md+; below md it's hidden, so this is the way back. */}
      <Link href="/applications" className="mb-6 inline-flex items-center gap-1.5 text-meta text-ink-tertiary motion-interactive hover:text-ink md:hidden">
        <ArrowLeft size={14} strokeWidth={1.75} /> Applications
      </Link>

      <p className="text-body text-ink-secondary">{o.company ?? "Company not stated"}</p>
      <h1 className="mt-1 text-title tracking-[-0.02em] text-ink">{o.title}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <StageTag stage={stage} />
        {stageDate(record) && <span className="text-meta text-ink-tertiary tabular-nums">· {formatFullDate(stageDate(record))}</span>}
      </div>

      <dl className="mt-6 divide-y divide-border border-y border-border">
        {o.location && (
          <Fact icon={MapPin} label="Location">
            {o.location}
          </Fact>
        )}
        {salary && (
          <Fact icon={Banknote} label="Salary">
            <span className="tabular-nums">{salary}</span>
          </Fact>
        )}
        <Fact icon={Building2} label="Source">
          via {sourceLabel(o.source)}
        </Fact>
        <Fact icon={FileCheck2} label="Listing">
          {listing}
        </Fact>
        {o.createdAt && (
          <Fact icon={CalendarDays} label="Posted">
            {longRunning ? `Originally posted ${formatPostedMonthYear(o.createdAt)}` : formatPostedShort(o.createdAt)}
          </Fact>
        )}
        {sponsorship && (
          <Fact icon={Users} label="Sponsorship">
            <span className="text-ink-secondary">{SPONSORSHIP_COPY[sponsorship.status]}</span>
            {sponsorship.evidence && <span className="mt-1 block text-ink-tertiary">&ldquo;{sponsorship.evidence}&rdquo;</span>}
          </Fact>
        )}
      </dl>

      <div className="mt-6 flex flex-col items-start gap-3">
        {o.description && (
          <button onClick={onOpenDescription} className="group inline-flex items-center gap-1.5 text-meta font-medium text-accent-strong motion-interactive hover:text-accent cursor-pointer">
            View job description <PanelRightOpen size={14} strokeWidth={1.75} className="motion-nudge" />
          </button>
        )}
        {/* Without an application link, the header action already is "View original listing". */}
        {o.originalUrl && o.applicationUrl && (
          <a href={o.originalUrl} target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-1.5 text-meta text-ink-secondary motion-interactive hover:text-ink">
            View original listing <ExternalLink size={13} strokeWidth={1.75} className="motion-nudge-out" />
          </a>
        )}
      </div>
    </div>
  );
}
