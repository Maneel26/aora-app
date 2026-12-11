import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { THEME_KEY, THEME_PREPAINT_SCRIPT, applyThemePreference, parseThemePreference, setThemePreference } from "./theme";
import { clearPreferences } from "./search-preferences/storage";
import { clearRecords } from "./applications/storage";

function fakeBrowser() {
  const store = new Map<string, string>();
  const attrs = new Map<string, string>();
  const root = { setAttribute: (n: string, v: string) => void attrs.set(n, v), removeAttribute: (n: string) => void attrs.delete(n) };
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) },
    dispatchEvent: () => true,
  };
  (globalThis as unknown as { document: unknown }).document = { documentElement: root };
  return { store, attrs };
}

test("defaults to System; only light/dark are ever treated as explicit", () => {
  assert.equal(parseThemePreference(null), "system");
  assert.equal(parseThemePreference("banana"), "system");
  assert.equal(parseThemePreference("dark"), "dark");
  assert.equal(parseThemePreference("light"), "light");
});

test("explicit choices persist and apply; System clears the override", () => {
  const { store, attrs } = fakeBrowser();
  setThemePreference("dark");
  assert.equal(store.get(THEME_KEY), "dark");
  assert.equal(attrs.get("data-theme"), "dark");
  setThemePreference("light");
  assert.equal(attrs.get("data-theme"), "light");
  setThemePreference("system");
  assert.equal(store.has(THEME_KEY), false);
  assert.equal(attrs.has("data-theme"), false);
});

test("Reset demo activity never touches the appearance preference", () => {
  const { store } = fakeBrowser();
  setThemePreference("dark");
  clearPreferences();
  clearRecords();
  assert.equal(store.get(THEME_KEY), "dark");
});

test("the pre-paint script applies only a stored light/dark choice", () => {
  const attrs = new Map<string, string>();
  const run = (stored: string | null) => {
    attrs.clear();
    new Function("localStorage", "document", THEME_PREPAINT_SCRIPT)(
      { getItem: () => stored },
      { documentElement: { setAttribute: (n: string, v: string) => attrs.set(n, v) } }
    );
    return attrs.get("data-theme") ?? "none";
  };
  assert.equal(run("dark"), "dark");
  assert.equal(run("light"), "light");
  assert.equal(run(null), "none");
  assert.equal(run("<script>"), "none");
  applyThemePreference("system", { setAttribute: () => assert.fail(), removeAttribute: () => {} });
});

test("the System-dark and explicit-dark token blocks are identical", () => {
  const css = readFileSync(join(process.cwd(), "app", "globals.css"), "utf8");
  const blocks = [...css.matchAll(/\/\* DARK-TOKENS-START \*\/([\s\S]*?)\/\* DARK-TOKENS-END \*\//g)].map((m) => m[1].replace(/\s+/g, " ").trim());
  assert.equal(blocks.length, 2);
  assert.equal(blocks[0], blocks[1]);
  // Every light token the dark theme overrides must exist in the light :root, so nothing is left unthemed by typo.
  const lightRoot = css.slice(css.indexOf(":root {"), css.indexOf("@media (prefers-color-scheme: dark)"));
  for (const name of blocks[0].match(/--[a-z0-9-]+(?=:)/g) ?? []) assert.ok(lightRoot.includes(`${name}:`), `${name} missing from light tokens`);
});
