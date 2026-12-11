"use client";

import { useCallback, useEffect, useState } from "react";
import { SearchPreferences } from "@/lib/profile-types";
import { initialPreferences } from "@/lib/profile-data";
import { readPreferences, writePreferences } from "./storage";

/**
 * The one canonical SearchPreferences source — the Search Brief UI and Opportunities discovery
 * both call this, never duplicate the state themselves.
 *
 * Hydration: both server and client render `initialPreferences` on first paint (the server has no
 * `localStorage`, so there'd be nothing honest to read anyway), then a client-only effect reads
 * the real stored value once mounted and corrects state. This is the standard safe pattern for
 * browser-storage-backed state in an SSR framework — first paint always matches between server and
 * client, so there's no hydration mismatch, just a harmless one-time correction immediately after.
 * `hydrated` lets a caller (discovery) wait for the real value instead of firing once on the
 * placeholder default and again on the corrected one.
 */
export function useSearchPreferences() {
  const [preferences, setPreferencesState] = useState<SearchPreferences>(initialPreferences);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Reading localStorage during render (instead of here) isn't an option — it would differ
    // between server and client and produce a real hydration mismatch, unlike the render-time
    // "adjusting state" pattern used elsewhere in this codebase for props-driven resets.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPreferencesState(readPreferences());
    setHydrated(true);
  }, []);

  const setPreferences = useCallback(
    (updater: SearchPreferences | ((prev: SearchPreferences) => SearchPreferences)) => {
      setPreferencesState((prev) => {
        const next = typeof updater === "function" ? (updater as (p: SearchPreferences) => SearchPreferences)(prev) : updater;
        writePreferences(next);
        return next;
      });
    },
    []
  );

  return { preferences, setPreferences, hydrated };
}
