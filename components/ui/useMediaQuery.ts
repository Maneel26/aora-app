"use client";

import { useSyncExternalStore } from "react";

/** Live media-query match (false on the server and first paint). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", onChange);
      return () => mql.removeEventListener("change", onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

/** Aora's desktop breakpoint (lg, 1024px): where detail drawers sit beside the list, non-modal. */
export const DESKTOP_QUERY = "(min-width: 64rem)";
