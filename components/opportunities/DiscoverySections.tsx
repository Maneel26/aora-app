"use client";

import { ArrowRight } from "lucide-react";
import { Opportunity } from "@/lib/types";
import { NEW_PREVIEW } from "./discovery";
import { NewCard } from "./DiscoveryItems";
import { ApplicationStatus } from "@/lib/applications/types";

/** What each card needs from the page. */
export interface ItemBindings {
  isSelected: (id: string) => boolean;
  isSaved: (id: string) => boolean;
  statusOf: (id: string) => ApplicationStatus;
  isDeemphasized: (id: string) => boolean;
  open: (o: Opportunity) => void;
  toggleSave: (o: Opportunity) => void;
}

/**
 * New for you's heading: a small colour key (the words say what it is — never colour alone), the name,
 * and "View all N →" — the one place the New count appears on the page.
 */
function SectionHeader({ id, swatch, title, count, onViewAll }: { id: string; swatch: string; title: string; count: number; onViewAll?: () => void }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
      <h2 id={id} className="flex items-baseline gap-2.5 text-section text-ink">
        <span aria-hidden="true" className={`h-2 w-2 shrink-0 translate-y-[-2px] self-center rounded-[2px] ${swatch}`} />
        {title}
      </h2>
      {onViewAll && count > 0 && (
        <button
          type="button"
          onClick={onViewAll}
          className="group -mr-2 inline-flex h-8 items-center gap-1 rounded-control px-2 text-meta font-medium text-ink-secondary motion-interactive hover:bg-wash hover:text-ink cursor-pointer"
        >
          View all {count}
          <ArrowRight aria-hidden="true" size={14} strokeWidth={1.75} className="motion-nudge" />
        </button>
      )}
    </div>
  );
}

/**
 * New for you — roles with a reliable publication date in the last 7 days (Aora's existing "New").
 * The expressive layer: three equal cards across (four as 2×2 at medium widths, two stacked on phones).
 * Equal widths on purpose: a wider first card read as a "top pick", and the order is not a ranking.
 */
export function NewForYou({ roles, bind, onViewAll, className = "" }: { roles: Opportunity[]; bind: ItemBindings; onViewAll: () => void; className?: string }) {
  return (
    <section aria-labelledby="new-for-you" className={`mt-12 ${className}`}>
      <SectionHeader id="new-for-you" swatch="bg-opp-new-accent" title="New for you" count={roles.length} onViewAll={onViewAll} />
      {roles.length === 0 ? (
        <p className="mt-2 text-meta text-ink-secondary">Nothing new this week. Roles first published in the last 7 days appear here.</p>
      ) : (
        <div className="@container mt-5">
          <div className="grid gap-3 @max-[519px]:[&>*:nth-child(n+3)]:hidden @min-[520px]:grid-cols-2 @min-[640px]:grid-cols-3 @min-[640px]:[&>*:nth-child(4)]:hidden">
            {roles.slice(0, NEW_PREVIEW).map((o, i) => (
              <NewCard
                key={o.id}
                tint={i}
                opportunity={o}
                selected={bind.isSelected(o.id)}
                saved={bind.isSaved(o.id)}
                status={bind.statusOf(o.id)}
                deemphasized={bind.isDeemphasized(o.id)}
                onOpen={() => bind.open(o)}
                onToggleSave={() => bind.toggleSave(o)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
