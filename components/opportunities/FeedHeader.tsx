"use client";

import { ReactNode } from "react";
import { PAGE_TITLE } from "@/components/ui/Typography";

interface FeedHeaderProps {
  /** One quiet line: "Roles matching your search brief" (or why there are none). */
  subtitle: ReactNode;
  /** "Updated 2m ago" — when the job boards were last fetched; subtle metadata. */
  updated?: string | null;
  /** Quiet one-line notices (updating, provider failures). */
  notices?: ReactNode;
}

/**
 * Stage 47: "Where am I?" — the title, one quiet subtitle and the update time; nothing else. No counts
 * here: the New count lives on New for you, and result counts appear only once the list is narrowed.
 * Desktop: "Updated …" sits right, on the subtitle's line. Phones: it drops below.
 */
export function FeedHeader({ subtitle, updated, notices }: FeedHeaderProps) {
  return (
    <header className="pt-6 md:pt-9">
      <h1 className={PAGE_TITLE}>Opportunities</h1>
      <div className="mt-1.5 flex flex-col gap-1 md:flex-row md:items-baseline md:justify-between md:gap-6">
        <p className="text-body text-ink-secondary">{subtitle}</p>
        {updated && <p className="text-label text-ink-tertiary">{updated}</p>}
      </div>
      {notices && (
        <p className="mt-2 inline-flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[6px] bg-paper-selected/70 px-2 py-0.5 text-label text-ink-secondary">{notices}</p>
      )}
    </header>
  );
}
