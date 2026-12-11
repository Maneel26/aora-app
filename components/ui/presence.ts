/**
 * The pure lifecycle behind usePresence (Stage 46C), testable without a browser.
 *
 *   closed ──open──▶ opening ──(next frame)──▶ open ──close──▶ closing ──(exit played)──▶ closed
 *
 * - "opening" is mounted with the closed styles for one frame so the entrance transition has a start.
 * - "closing" stays mounted (and inert) while the exit plays, then unmounts.
 * - Re-opening during "closing" goes straight back to "opening" — no stuck or duplicate layer; closing
 *   during "opening" goes straight to "closing".
 */
export type PresencePhase = "closed" | "opening" | "open" | "closing";

/** Phase after the `open` prop changes (applied during render). */
export function presenceFor(phase: PresencePhase, open: boolean): PresencePhase {
  if (open) return phase === "closed" || phase === "closing" ? "opening" : phase;
  return phase === "open" || phase === "opening" ? "closing" : phase;
}

/** Phase once the pending step finishes (a frame for "opening", the exit for "closing"). */
export function settledPhase(phase: PresencePhase): PresencePhase {
  if (phase === "opening") return "open";
  if (phase === "closing") return "closed";
  return phase;
}

/** How long "closing" waits before unmounting: the exit duration, or nothing under reduced motion. */
export function exitWaitMs(exitMs: number, reducedMotion: boolean): number {
  return reducedMotion ? 0 : exitMs;
}

/** What the layer renders for a phase. */
export function presenceView(phase: PresencePhase) {
  return {
    /** Keep the element in the DOM. */
    mounted: phase !== "closed",
    /** data-state for motion-panel / motion-scrim: only "open" shows. */
    dataState: phase === "open" ? ("open" as const) : ("closed" as const),
    /** Interactive (keyboard, pointer, screen readers). False while opening's first frame and while closing. */
    interactive: phase === "open" || phase === "opening",
  };
}

/**
 * Whether the object now shown arrived by switching from another while the layer stayed open (its
 * content gets the switch fade) — never for the first object on open, never while closed.
 */
export function arrivedBySwitch(prev: { open: boolean; key: string | null }, open: boolean, key: string | null): boolean {
  return open && prev.open && prev.key !== null && key !== null && prev.key !== key;
}
