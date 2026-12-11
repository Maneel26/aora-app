"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NavItem, isActivePath } from "./navigation";

interface NavLinkProps extends NavItem {
  collapsed: boolean;
  /** A real count (e.g. active applications) — omitted when absent or zero. */
  count?: number;
}

/**
 * Stage 46B: the tile, edge marker and icon colour ease in at the new destination (no press scaling
 * on rows, no indicator travelling the length of the sidebar); a changed count cross-fades.
 *
 * Active = a raised white tile (hairline ring + control shadow) with a short indigo edge marker,
 * indigo icon and semibold ink text — clearly visible on the grey sidebar; hover = a neutral wash.
 * 40px rows (14px / 550 labels), 8px corners — a list item, not a pill.
 */
export function NavLink({ href, label, icon: Icon, collapsed, count }: NavLinkProps) {
  const pathname = usePathname();
  const isActive = isActivePath(href, pathname);

  return (
    <Link
      href={href}
      aria-current={isActive ? "page" : undefined}
      aria-label={collapsed ? label : undefined}
      title={collapsed ? label : undefined}
      className={`group relative flex h-10 items-center rounded-control text-nav motion-interactive ${collapsed ? "mx-auto w-10 justify-center" : "gap-3 px-3"} ${
        isActive ? "bg-paper-raised text-ink shadow-control ring-1 ring-hairline" : "text-ink-secondary hover:bg-wash hover:text-ink"
      }`}
    >
      {/* Active marker: a short indigo bar on the leading edge, readable on the grey sidebar. Always
          rendered so it can fade/grow in at the new destination while the old one fades out (Stage
          46B) — it does not travel between rows. */}
      <span
        aria-hidden="true"
        className={`motion-interactive absolute left-0 top-1/2 h-4 w-[3px] -translate-y-1/2 rounded-r-full bg-accent ${isActive ? "opacity-100" : "scale-y-50 opacity-0"}`}
      />
      <Icon
        size={17}
        strokeWidth={isActive ? 2 : 1.75}
        className={`shrink-0 motion-interactive ${isActive ? "text-accent" : "text-ink-tertiary group-hover:text-ink-secondary"}`}
      />
      {!collapsed && (
        <>
          <span className="min-w-0 flex-1 truncate">{label}</span>
          {count != null && count > 0 && (
            <span
              key={count}
              className={`motion-swap min-w-5 rounded-[5px] px-1.5 text-center text-caption font-medium leading-[18px] tabular-nums ${
                isActive ? "bg-accent-soft text-accent-strong" : "bg-wash text-ink-secondary"
              }`}
            >
              {count}
            </span>
          )}
        </>
      )}
    </Link>
  );
}
