"use client";

import { UnderlineTabs } from "@/components/ui/UnderlineTabs";

export type SheetTabId = "overview" | "description" | "aora";

/** The role, the original listing, and Aora's read are separate destinations — each is a genuinely
    different kind of content (summary, raw source text, AI interpretation). Same underline tabs as
    the feed and Prepare. */
export function SheetTabs({ active, onChange }: { active: SheetTabId; onChange: (id: SheetTabId) => void }) {
  return (
    <UnderlineTabs
      active={active}
      onChange={onChange}
      rule={false}
      tabs={[
        { id: "overview", label: "Overview" },
        { id: "description", label: "Job description" },
        { id: "aora", label: "Aora" },
      ]}
    />
  );
}
