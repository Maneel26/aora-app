"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { RECORDS_CHANGED_EVENT, readRecords } from "@/lib/applications/storage";

/**
 * Read-only count of Interested + Applied records for the sidebar — the same persisted records the
 * Applications page lists. Re-reads when records are written, on another tab's change, and on
 * navigation. Null until mounted (localStorage is browser-only), so no hydration mismatch.
 */
export function useActiveApplicationCount(): number | null {
  const pathname = usePathname();
  const [count, setCount] = useState<number | null>(null);

  useEffect(() => {
    const read = () => setCount(Object.values(readRecords()).filter((r) => r.status !== "none").length);
    read();
    window.addEventListener(RECORDS_CHANGED_EVENT, read);
    window.addEventListener("storage", read);
    return () => {
      window.removeEventListener(RECORDS_CHANGED_EVENT, read);
      window.removeEventListener("storage", read);
    };
  }, [pathname]);

  return count;
}
