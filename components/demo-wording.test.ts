import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { SETTINGS_COPY } from "./settings/SettingsExperience";

/** Every production component source (dev-only diagnostics excluded). */
function sources(dir = join(process.cwd(), "components")): { file: string; text: string }[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "dev" ? [] : sources(path);
    return path.endsWith(".tsx") ? [{ file: path, text: readFileSync(path, "utf8").replace(/&apos;/g, "'") }] : [];
  });
}

test("no copy claims the bundled demo experience is the visitor's own", () => {
  const banned = [/your experience/i, /experience you'?ve added/i, /your projects/i, /your evidence/i, /your own statements/i, /Local profile/];
  for (const { file, text } of sources()) {
    for (const pattern of banned) assert.doesNotMatch(text, pattern, `${file} contains ${pattern}`);
  }
});

test("the sidebar identity and My experience note say this is Emmanuel's demo", () => {
  const all = sources().map((s) => s.text).join("\n");
  assert.match(all, /Demo profile/);
  assert.match(all, /This demo uses Emmanuel's Product Design experience to show how Aora connects evidence to role requirements\./);
});

test("Settings copy separates bundled demo data, browser activity and AI processing without overclaiming", () => {
  assert.match(SETTINGS_COPY.demoExperience, /Emmanuel's Product Design projects/);
  assert.match(SETTINGS_COPY.yourActivity, /stored in this browser/);
  assert.match(SETTINGS_COPY.yourActivity, /aren't synced between devices/);
  assert.match(SETTINGS_COPY.aiProcessing, /OpenAI/);
  assert.match(SETTINGS_COPY.reset, /Demo experience is not affected/);
  const everything = Object.values(SETTINGS_COPY).join(" ");
  assert.doesNotMatch(everything, /encrypt|zero[- ]retention|permanently delet|never leaves|account/i);
});
