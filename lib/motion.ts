/**
 * The motion system's durations, for the few places JavaScript has to wait for an animation (e.g.
 * letting a removed chip finish fading before it leaves the layout). The CSS tokens in
 * app/globals.css are the source of truth; lib/motion.test.ts keeps these in step with them.
 */
export const MOTION_MS = { press: 80, fast: 140, default: 180, slow: 240, panel: 260, panelExit: 180 } as const;

/** True when the visitor asked the OS for reduced motion — then nothing waits for an animation. */
export function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
