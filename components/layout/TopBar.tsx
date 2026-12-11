"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronRight, Settings } from "lucide-react";
import { routeMeta } from "./navigation";
import { AoraLogo } from "@/components/brand/AoraLogo";

/** Where a page can mount its own top-bar controls (Applications portals its search in here). */
export const TOP_BAR_SLOT_ID = "top-bar-slot";

/**
 * The workspace's compact top bar: where you are (section / page), a slot for page-owned controls
 * such as search — only pages that actually have search put one here, so nothing in the bar is
 * decorative — and, on phones only (no sidebar there), the Settings gear. On desktop Settings lives
 * in the sidebar, so the bar has no second entry point.
 */
export function TopBar() {
  const pathname = usePathname();
  const meta = routeMeta(pathname);

  return (
    // Opportunities (desktop) has no top bar: there the bar would only repeat the sidebar's selection as
    // a breadcrumb, and it hosts no page controls. Phones keep it everywhere (logo + Settings, no crumbs).
    <header className={`flex h-12 shrink-0 items-center gap-4 border-b border-border bg-paper-raised px-4 md:px-5 ${pathname === "/" ? "md:hidden" : ""}`}>
      <AoraLogo size={18} className="md:hidden" />
      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1.5 text-meta md:flex">
        {meta && (
          <>
            {meta.section && (
              <>
                <span className="text-ink-tertiary">{meta.section}</span>
                <ChevronRight size={14} strokeWidth={1.75} className="shrink-0 text-border-strong" />
              </>
            )}
            {meta.parent && (
              <>
                <Link href={meta.parent.href} className="text-ink-tertiary motion-interactive hover:text-ink">
                  {meta.parent.label}
                </Link>
                <ChevronRight size={14} strokeWidth={1.75} className="shrink-0 text-border-strong" />
              </>
            )}
            <span className="truncate font-medium text-ink">{meta.label}</span>
          </>
        )}
      </nav>

      <div id={TOP_BAR_SLOT_ID} className="flex min-w-0 flex-1 justify-center" />

      <Link
        href="/settings"
        aria-label="Settings"
        aria-current={pathname.startsWith("/settings") ? "page" : undefined}
        title="Settings"
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-control motion-interactive motion-press-icon md:hidden ${
          pathname.startsWith("/settings") ? "bg-accent-soft text-accent-strong" : "text-ink-tertiary hover:bg-paper-hover hover:text-ink"
        }`}
      >
        <Settings size={16} strokeWidth={1.75} />
      </Link>
    </header>
  );
}
