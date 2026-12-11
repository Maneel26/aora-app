"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { NAV_GROUPS, isActivePath } from "./navigation";
import { useActiveApplicationCount } from "./useActiveApplicationCount";

const SHORT_LABEL: Record<string, string> = { "/": "Roles", "/applications": "Applications", "/profile": "Brief", "/evidence": "Experience" };

/**
 * Phone navigation: the sidebar is hidden below md, so the same destinations (one nav definition,
 * navigation.ts) sit in a bottom bar. Settings is the top bar's gear on phones (the sidebar's
 * Settings item is desktop-only).
 */
export function MobileNav() {
  const pathname = usePathname();
  const applicationCount = useActiveApplicationCount();
  const items = NAV_GROUPS.flatMap((g) => g.items);
  return (
    <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-paper-raised/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <ul className="grid grid-cols-4">
        {items.map(({ href, label, icon: Icon }) => {
          const active = isActivePath(href, pathname);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} aria-label={label} className={`relative flex h-14 flex-col items-center justify-center gap-0.5 text-caption font-medium motion-interactive ${active ? "text-accent-strong" : "text-ink-tertiary"}`}>
                {active && <span aria-hidden="true" className="absolute inset-x-6 top-0 h-[2px] rounded-b-full bg-accent" />}
                <span className="relative">
                  <Icon size={19} strokeWidth={active ? 2 : 1.75} />
                  {href === "/applications" && applicationCount != null && applicationCount > 0 && (
                    <span key={applicationCount} className="motion-swap absolute -right-2.5 -top-1.5 min-w-4 rounded-full bg-accent px-1 text-center text-[10px] leading-4 text-on-accent tabular-nums">{applicationCount}</span>
                  )}
                </span>
                {SHORT_LABEL[href] ?? label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
