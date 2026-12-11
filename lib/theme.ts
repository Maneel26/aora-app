/**
 * Appearance preference (Stage 44): System / Light / Dark, stored only in this browser.
 * - "system" = no stored value and no `data-theme` attribute: CSS follows `prefers-color-scheme`
 *   live (app/globals.css), so an OS change applies immediately with no JavaScript.
 * - "light" / "dark" = stored under THEME_KEY and applied as `data-theme` on <html>.
 * The pre-paint script in app/layout.tsx applies a stored choice before first paint (no flash).
 * A view preference, not demo data: Settings → Reset demo activity never touches it.
 */
export type ThemePreference = "system" | "light" | "dark";

export const THEME_KEY = "aora:theme";

export function parseThemePreference(raw: unknown): ThemePreference {
  return raw === "light" || raw === "dark" ? raw : "system";
}

export function readThemePreference(): ThemePreference {
  if (typeof window === "undefined") return "system";
  try {
    return parseThemePreference(window.localStorage.getItem(THEME_KEY));
  } catch {
    return "system";
  }
}

/** Persists (or, for System, clears) the choice and applies it to <html> immediately. */
export function setThemePreference(preference: ThemePreference): void {
  if (typeof window === "undefined") return;
  try {
    if (preference === "system") window.localStorage.removeItem(THEME_KEY);
    else window.localStorage.setItem(THEME_KEY, preference);
  } catch {
    // Storage unavailable — still apply for this visit.
  }
  applyThemePreference(preference);
}

export function applyThemePreference(preference: ThemePreference, root: { setAttribute(n: string, v: string): void; removeAttribute(n: string): void } = document.documentElement): void {
  if (preference === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", preference);
}

/** Runs in <head> before first paint. Kept tiny and dependency-free; a stored "light"/"dark" only. */
export const THEME_PREPAINT_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`;
