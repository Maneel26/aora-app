"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useListingReconciliation } from "@/lib/applications/useListingReconciliation";
import { useOpportunityRecords } from "@/lib/applications/useOpportunityRecords";
import { OpportunityRecord } from "@/lib/applications/types";
import { applicationStage } from "@/lib/applications/destination";
import { formatPostedShort, sourceLabel } from "@/lib/format";
import { UnderlineTabs } from "@/components/ui/UnderlineTabs";
import { ApplicationsIllustration, EmptyState, SearchIllustration } from "@/components/brand/Illustrations";
import { RowChevron, TABLE_META, TABLE_ROW, TABLE_ROW_INTERACTIVE, TABLE_TITLE, TableHeader, TableSurface } from "@/components/ui/DataTable";
import { TopBarSearch } from "@/components/layout/TopBarSearch";
import { StageTag, formatFullDate, stageDate } from "./workspace/StageTag";
import { PAGE_TITLE } from "@/components/ui/Typography";

type Stage = "interested" | "applied";

const GRID = "@min-[760px]:grid @min-[760px]:grid-cols-[minmax(0,1fr)_170px_190px_120px_16px] @min-[760px]:items-center @min-[760px]:gap-x-6";
const CHECKABLE = /^(greenhouse|ashby|lever|workable):/;

/** The most recent thing that happened to this application — what "Updated" means here. */
function updatedAt(r: OpportunityRecord): string | null {
  return [r.appliedAt, r.applicationOpenedAt, r.interestedAt].filter((d): d is string => !!d).sort().at(-1) ?? null;
}

/** "Today" / "3 days ago" for the last two weeks, then the full date. */
function formatUpdated(iso: string | null): string {
  if (!iso) return "—";
  const short = formatPostedShort(iso);
  return short && /today|yesterday|days ago/i.test(short) ? short : (formatFullDate(iso) ?? "—");
}

/** From the provider's own feed at the last successful check — never inferred. */
function ListingCell({ record }: { record: OpportunityRecord }) {
  if (record.listingStatus === "no_longer_listed")
    return (
      <span className="inline-flex items-center gap-2 text-meta text-ink-secondary">
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-border-strong" /> No longer listed
      </span>
    );
  if (record.listingStatus === "listed")
    return (
      <span className="inline-flex items-center gap-2 text-meta font-medium text-success" title={record.listingCheckedAt ? `Present on the employer's job board at the last check (${formatFullDate(record.listingCheckedAt)})` : undefined}>
        <span aria-hidden="true" className="h-2 w-2 rounded-full bg-success" /> Verified open
      </span>
    );
  return <span className="text-meta text-ink-tertiary">{CHECKABLE.test(record.opportunity.id) ? "Not checked yet" : "Can't be verified"}</span>;
}

function ApplicationRow({ record }: { record: OpportunityRecord }) {
  const o = record.opportunity;
  const stage = applicationStage(record) ?? "interested";
  return (
    <Link
      href={`/applications/${encodeURIComponent(o.id)}`}
      className={`${TABLE_ROW} block ${TABLE_ROW_INTERACTIVE} ${GRID}`}
    >
      <div className="min-w-0">
        <p className={TABLE_TITLE}>{o.title}</p>
        <p className={`mt-0.5 flex min-w-0 flex-wrap items-center gap-x-1.5 ${TABLE_META}`}>
          <span className="truncate">{o.company ?? "Company not stated"}</span>
          {o.location && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{o.location}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{sourceLabel(o.source)}</span>
        </p>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 @min-[760px]:contents">
        <div className="flex items-center gap-2 @min-[760px]:block">
          <StageTag stage={stage} />
          <p className="text-label text-ink-tertiary tabular-nums @min-[760px]:mt-1">{formatFullDate(stageDate(record))}</p>
        </div>
        <ListingCell record={record} />
        <p className="text-meta text-ink-tertiary tabular-nums">{formatUpdated(updatedAt(record))}</p>
        <RowChevron />
      </div>
    </Link>
  );
}

/**
 * Application management (Stage 36): a compact list that scales to 20+ applications — Role / Status
 * / Listing / Updated. Interested and Applied stay the two truthful states ("Application opened" is
 * a stage within Interested). Evidence analysis lives in each workspace, not here.
 */
export function ApplicationsExperience() {
  const { records, hydrated, applyListingChecks } = useOpportunityRecords();
  useListingReconciliation(records, hydrated, applyListingChecks);
  const [stage, setStage] = useState<Stage>("interested");
  const [search, setSearch] = useState("");

  const all = useMemo(() => Object.values(records), [records]);
  const byUpdated = (a: OpportunityRecord, b: OpportunityRecord) => (updatedAt(b) ?? "").localeCompare(updatedAt(a) ?? "");
  const interested = useMemo(() => all.filter((r) => r.status === "interested").sort(byUpdated), [all]);
  const applied = useMemo(() => all.filter((r) => r.status === "applied").sort(byUpdated), [all]);
  const query = search.trim().toLowerCase();
  const visible = (stage === "interested" ? interested : applied).filter((r) => !query || `${r.opportunity.title} ${r.opportunity.company ?? ""}`.toLowerCase().includes(query));

  if (!hydrated) return null;

  return (
    <div>
      <TopBarSearch value={search} onChange={setSearch} placeholder="Search applications…" />
      <h1 className={PAGE_TITLE}>Applications</h1>
      <p className="mt-1 text-body text-ink-secondary">Roles you&apos;re preparing for, and ones you&apos;ve already applied to.</p>

      <div className="mt-6 border-b border-border">
        <UnderlineTabs
          rule={false}
          size="lg"
          active={stage}
          onChange={setStage}
          tabs={[
            { id: "interested", label: "Interested", count: interested.length },
            { id: "applied", label: "Applied", count: applied.length },
          ]}
        />
      </div>

      {interested.length === 0 && applied.length === 0 ? (
        <div className="mt-5 rounded-card bg-paper-raised shadow-surface ring-1 ring-hairline">
          <EmptyState
            illustration={<ApplicationsIllustration />}
            title="You haven't marked any opportunities as interested yet"
            action={
              <Link href="/" className="text-meta font-medium text-accent-strong underline-offset-4 hover:underline">
                Browse opportunities
              </Link>
            }
          >
            Roles you mark as interested appear here, with a workspace to prepare your application.
          </EmptyState>
        </div>
      ) : visible.length === 0 ? (
        <div className="mt-5 rounded-card bg-paper-raised shadow-surface ring-1 ring-hairline">
          <EmptyState
            illustration={query ? <SearchIllustration width={128} /> : <ApplicationsIllustration width={128} />}
            title={query ? "No applications match your search" : stage === "interested" ? "No roles you're currently preparing" : "No applications marked as applied yet"}
          />
        </div>
      ) : (
        <TableSurface className="aora-stagger mt-5">
          <TableHeader grid={GRID} columns={["Role", "Status", "Listing", "Updated", ""]} />
          {visible.map((r) => (
            <ApplicationRow key={r.opportunity.id} record={r} />
          ))}
        </TableSurface>
      )}
    </div>
  );
}
