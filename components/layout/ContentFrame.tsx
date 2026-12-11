"use client";

import { ReactNode } from "react";
import { usePathname } from "next/navigation";

/**
 * Opportunities is a full-height workspace (Workspace | Context) that manages its own regions and
 * scrolling; every other page keeps the standard padded, centred frame.
 */
export function ContentFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/") return <div className="md:h-full">{children}</div>;
  // The Application Workspace is a two-column working environment (context rail + workspace).
  if (pathname.startsWith("/applications/")) return <div className="mx-auto max-w-[1320px] px-5 py-6 md:px-8">{children}</div>;
  return <div className="mx-auto max-w-6xl px-8 py-8 md:px-12 md:py-9">{children}</div>;
}
