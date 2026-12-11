"use client";

import { useEffect, useState } from "react";
import { MOTION_MS, prefersReducedMotion } from "@/lib/motion";
import { arrivedBySwitch, exitWaitMs, PresencePhase, presenceFor, presenceView, settledPhase } from "./presence";

/**
 * Mount → animate in → (open) → animate out → unmount, for drawers and sheets (rules in ./presence.ts).
 * The application state closes immediately; only the visual shell lingers for the exit, inert. Under
 * reduced motion nothing waits.
 */
export function usePresence(open: boolean, exitMs: number = MOTION_MS.panelExit) {
  const [phase, setPhase] = useState<PresencePhase>(open ? "open" : "closed");
  const next = presenceFor(phase, open);
  if (next !== phase) setPhase(next); // adjusting state during render — no stale frame

  useEffect(() => {
    if (phase === "opening") {
      // Two frames: the closed styles must be painted once before switching to open.
      let raf2 = 0;
      const raf1 = requestAnimationFrame(() => {
        raf2 = requestAnimationFrame(() => setPhase((p) => (p === "opening" ? settledPhase(p) : p)));
      });
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
      };
    }
    if (phase === "closing") {
      const t = window.setTimeout(() => setPhase((p) => (p === "closing" ? settledPhase(p) : p)), exitWaitMs(exitMs, prefersReducedMotion()));
      return () => window.clearTimeout(t);
    }
  }, [phase, exitMs]);

  return { phase, ...presenceView(phase) };
}

/**
 * True when the current object arrived by switching from another one while the layer was already
 * open (so its content gets the switch fade), false for the first object shown on open. Held in
 * state so later re-renders (e.g. analysis loading) never cut the fade short.
 */
export function useObjectSwitch(open: boolean, objectKey: string | null): boolean {
  const [seen, setSeen] = useState<{ open: boolean; key: string | null; switched: boolean }>({ open, key: objectKey, switched: false });
  if (seen.open !== open || seen.key !== objectKey) {
    setSeen({ open, key: objectKey, switched: arrivedBySwitch(seen, open, objectKey) });
  }
  return seen.switched;
}
