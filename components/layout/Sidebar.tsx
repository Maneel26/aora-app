"use client";

import { useEffect, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NAV_GROUPS, SETTINGS_ITEM } from "./navigation";
import { NavLink } from "./NavLink";
import { AccountControl } from "./AccountControl";
import { AoraLogo, AoraMark } from "@/components/brand/AoraLogo";
import { useActiveApplicationCount } from "./useActiveApplicationCount";

const COLLAPSED_KEY = "aora:sidebar-collapsed";

/**
 * The app chrome's navigation column (Stage 31): 224px on the cool-grey app surface, no border of
 * its own — the inset workspace panel beside it provides the edge. Groups are small sentence-case
 * labels; Settings and the account area are anchored at the bottom. Collapses to a 60px icon rail (remembered per
 * browser; a view preference only).
 */
export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false);
  const applicationCount = useActiveApplicationCount();

  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (window.localStorage.getItem(COLLAPSED_KEY) === "1") setCollapsed(true);
    } catch {
      // Storage unavailable — stay expanded.
    }
  }, []);

  function toggle() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // View preference only; fine to lose.
      }
      return next;
    });
  }

  return (
    <aside
      className={`hidden shrink-0 flex-col bg-sidebar py-3 transition-[width] duration-(--motion-slow) ease-standard motion-reduce:transition-none md:flex md:h-full ${
        collapsed ? "w-[60px] px-2" : "w-[224px] px-3"
      }`}
    >
      <div className={`flex items-center ${collapsed ? "flex-col gap-2" : "h-9 justify-between pl-3"}`}>
        {collapsed ? (
          <span role="img" aria-label="Aora" className="flex h-9 items-center">
            <AoraMark size={18} />
          </span>
        ) : (
          <AoraLogo size={20} />
        )}
        <button
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="flex h-7 w-7 items-center justify-center rounded-control text-ink-tertiary motion-interactive motion-press-icon hover:bg-wash hover:text-ink cursor-pointer"
        >
          {collapsed ? <PanelLeftOpen size={16} strokeWidth={1.75} /> : <PanelLeftClose size={16} strokeWidth={1.75} />}
        </button>
      </div>

      <nav className="mt-7 flex flex-1 flex-col gap-7 overflow-y-auto scroll-area">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            {collapsed ? (
              <div className="mx-auto mb-2 h-px w-5 bg-border-strong first:hidden" />
            ) : (
              <p className="mb-2 px-3 text-label font-[550] text-ink-tertiary">{group.label}</p>
            )}
            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <NavLink key={item.href} {...item} collapsed={collapsed} count={item.href === "/applications" ? (applicationCount ?? undefined) : undefined} />
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Settings: the same nav item, set apart from the workflow groups by space alone. */}
      <div className="flex shrink-0 flex-col pt-4">
        <NavLink {...SETTINGS_ITEM} collapsed={collapsed} />
      </div>

      <div className="shrink-0 pt-3">
        <AccountControl collapsed={collapsed} />
      </div>
    </aside>
  );
}
