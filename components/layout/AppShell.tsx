import { ReactNode } from "react";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { ContentFrame } from "./ContentFrame";
import { MobileNav } from "./MobileNav";

/**
 * Three layers (Stage 31): the cool-grey app chrome carries the sidebar; the workspace is an inset
 * panel on top of it (hairline edge, 12px corners) with a compact top bar and its own slightly
 * lighter canvas; white working surfaces sit on that canvas. Viewport-height on md+ — only `main`
 * scrolls, so the sidebar and top bar never move. Below md the sidebar is hidden and the page
 * reverts to ordinary document flow.
 */
export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col bg-app md:h-dvh md:flex-row md:overflow-hidden">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col md:h-full md:py-2 md:pr-2">
        <div className="flex min-h-dvh flex-1 flex-col bg-paper md:min-h-0 md:overflow-hidden md:rounded-[12px] md:border md:border-border md:shadow-surface">
          <TopBar />
          {/* Bottom padding on phones clears the fixed bottom navigation. */}
          <main className="min-h-0 min-w-0 flex-1 pb-16 md:overflow-y-auto scroll-area md:pb-0">
            <ContentFrame>{children}</ContentFrame>
          </main>
          <MobileNav />
        </div>
      </div>
    </div>
  );
}
