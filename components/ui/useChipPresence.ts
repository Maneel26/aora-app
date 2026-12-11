"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MOTION_MS, prefersReducedMotion } from "@/lib/motion";
import { chipClassFor, pruneBaseline } from "./chipPresence";

/** How long after mount chips count as "already there" — stored values arrive just after hydration. */
const SETTLE_MS = 500;

/**
 * Chip add/remove motion without a library (rules in ./chipPresence.ts). Nothing animates while the
 * list settles (first render plus values restored from storage just after hydration), so a page load
 * never cascades. After that, a chip that appears gets `motion-chip-in` — including one that was
 * removed earlier and added again. Removing marks the chip as leaving
 * (`motion-chip-out`) and commits the real removal once that short exit has played — immediately
 * under reduced motion. The underlying data only changes in `commit`, exactly as before.
 */
export function useChipPresence(keys: string[]) {
  const latest = useRef(keys);
  const [baseline, setBaseline] = useState<ReadonlySet<string> | null>(null);
  const [leaving, setLeaving] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    latest.current = keys;
  });
  // A chip that has left the list is forgotten, so adding it again animates in again.
  const keySignature = keys.join("\u0000");
  useEffect(() => {
    setBaseline((prev) => (prev === null ? prev : pruneBaseline(prev, latest.current)));
  }, [keySignature]);
  useEffect(() => {
    const t = window.setTimeout(() => setBaseline(new Set(latest.current)), SETTLE_MS);
    return () => window.clearTimeout(t);
  }, []);

  const remove = useCallback((key: string, commit: () => void) => {
    if (prefersReducedMotion()) {
      commit();
      return;
    }
    setLeaving((prev) => new Set(prev).add(key));
    window.setTimeout(() => {
      commit();
      setLeaving((prev) => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }, MOTION_MS.fast);
  }, []);

  const chipClass = useCallback((key: string) => chipClassFor(key, baseline, leaving), [leaving, baseline]);

  return { chipClass, remove, isLeaving: (key: string) => leaving.has(key) };
}
