import { Briefcase, Compass, FileText, Layers, LucideIcon, Settings } from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

// Only real destinations. Saved roles live in Opportunities' own Saved tab. Settings sits apart from
// these groups, at the foot of the sidebar (SETTINGS_ITEM).
export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { href: "/", label: "Opportunities", icon: Compass },
      { href: "/applications", label: "Applications", icon: Briefcase },
    ],
  },
  {
    label: "Personalise",
    items: [
      { href: "/profile", label: "Search brief", icon: FileText },
      { href: "/evidence", label: "My experience", icon: Layers },
    ],
  },
];

/** Settings: its own item at the bottom of the sidebar (desktop); the top bar's gear on phones. */
export const SETTINGS_ITEM: NavItem = { href: "/settings", label: "Settings", icon: Settings };

export function isActivePath(href: string, pathname: string): boolean {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

/** Breadcrumb for the top bar — derived from the same nav definition, never a second list. */
export function routeMeta(pathname: string): { section?: string; label: string; parent?: { href: string; label: string } } | null {
  if (pathname.startsWith("/settings")) return { label: "Settings" };
  for (const group of NAV_GROUPS) {
    for (const item of group.items) {
      if (!isActivePath(item.href, pathname)) continue;
      if (item.href === "/applications" && pathname !== "/applications") {
        return { section: group.label, parent: { href: item.href, label: item.label }, label: "Application workspace" };
      }
      return { section: group.label, label: item.label };
    }
  }
  return null;
}
