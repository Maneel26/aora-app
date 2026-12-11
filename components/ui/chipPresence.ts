/**
 * The pure rules behind useChipPresence, kept separate so they can be tested without a browser.
 *
 * - `baseline` is null while the list is still settling (first render + values restored from storage
 *   right after hydration): nothing animates in then.
 * - After it settles, `baseline` holds the chips that are currently mounted and not "new". A chip
 *   that isn't in it animates in.
 * - When a chip actually leaves the list it is dropped from the baseline (`pruneBaseline`), so if the
 *   same chip is added again later it animates in again — presence follows the current mount
 *   lifecycle, not "has this key ever existed".
 */
export type ChipMotionClass = "" | "motion-chip-in" | "motion-chip-out";

export function chipClassFor(key: string, baseline: ReadonlySet<string> | null, leaving: ReadonlySet<string>): ChipMotionClass {
  if (leaving.has(key)) return "motion-chip-out";
  if (baseline === null || baseline.has(key)) return "";
  return "motion-chip-in";
}

/** The baseline minus chips that are no longer in the list. Returns the same Set when nothing left. */
export function pruneBaseline(baseline: ReadonlySet<string>, keys: readonly string[]): ReadonlySet<string> {
  const present = new Set(keys);
  if ([...baseline].every((k) => present.has(k))) return baseline;
  return new Set([...baseline].filter((k) => present.has(k)));
}
