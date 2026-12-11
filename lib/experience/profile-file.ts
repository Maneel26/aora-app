import { promises as fs } from "node:fs";
import path from "node:path";
import { OwnerAnalyses, OwnerProfile } from "./types";
import { validateOwnerAnalyses, validateOwnerProfile } from "./validate-profile";

/** Local owner tooling only (authoring routes + scripts): read fresh from disk, write after validation. */
const DIR = path.join(process.cwd(), "lib", "experience");
export const PROFILE_FILE = path.join(DIR, "owner-profile.json");
export const ANALYSES_FILE = path.join(DIR, "owner-analyses.json");

export async function readOwnerProfile(): Promise<OwnerProfile> {
  const result = validateOwnerProfile(JSON.parse(await fs.readFile(PROFILE_FILE, "utf8")));
  if (!result.ok) throw new Error(`owner-profile.json is invalid: ${result.error}`);
  return result.value;
}

export async function readOwnerAnalyses(): Promise<OwnerAnalyses> {
  const result = validateOwnerAnalyses(JSON.parse(await fs.readFile(ANALYSES_FILE, "utf8")));
  if (!result.ok) throw new Error(`owner-analyses.json is invalid: ${result.error}`);
  return result.value;
}

/** Validates both, then writes both — never one half of an update. */
export async function writeOwnerFiles(profile: OwnerProfile, analyses: OwnerAnalyses): Promise<void> {
  const p = validateOwnerProfile(profile);
  if (!p.ok) throw new Error(p.error);
  const a = validateOwnerAnalyses(analyses);
  if (!a.ok) throw new Error(a.error);
  await fs.writeFile(PROFILE_FILE, JSON.stringify(p.value, null, 2) + "\n", "utf8");
  await fs.writeFile(ANALYSES_FILE, JSON.stringify(a.value, null, 2) + "\n", "utf8");
}
