import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { validateOwnerAnalyses, validateOwnerProfile } from "./validate-profile";
import { projectFingerprint, staleProjectIds } from "./fingerprint";
import { validateAnalysisResult } from "@/lib/experience-analysis/validate";

/**
 * Deployment guard for the committed owner files. If this fails, owner-profile.json changed without
 * its analyses being regenerated: run `npm run experience:analyse` and commit both files. (The same
 * check runs as `prebuild`, so a stale profile can't be deployed.)
 */
const read = (f: string) => JSON.parse(readFileSync(join(process.cwd(), "lib", "experience", f), "utf8"));
const profile = validateOwnerProfile(read("owner-profile.json"));
const analyses = validateOwnerAnalyses(read("owner-analyses.json"));

test("both owner files are valid", () => {
  assert.equal(profile.ok, true, profile.ok ? "" : profile.error);
  assert.equal(analyses.ok, true, analyses.ok ? "" : analyses.error);
});

test("every project has an up-to-date analysis (none stale, none missing, none orphaned)", () => {
  if (!profile.ok || !analyses.ok) return;
  const stale = staleProjectIds(profile.value.projects, analyses.value.analyses);
  assert.deepEqual(stale, [], `Stale analyses for: ${stale.join(", ")} — run npm run experience:analyse`);
  const orphans = analyses.value.analyses.filter((a) => !profile.value.projects.some((p) => p.id === a.projectId));
  assert.deepEqual(orphans.map((a) => a.projectId), []);
});

test("every stored interpretation cites real statements of its own project", () => {
  if (!profile.ok || !analyses.ok) return;
  for (const a of analyses.value.analyses) {
    const project: (typeof profile.value.projects)[number] = profile.value.projects.find((p) => p.id === a.projectId)!;
    const { invalidSupportingReferences } = validateAnalysisResult({ capabilities: a.capabilities }, project);
    assert.deepEqual(invalidSupportingReferences, [], `${project.name} cites statements that don't exist`);
  }
});

test("no placeholder date is presented as real", () => {
  const raw = readFileSync(join(process.cwd(), "lib", "experience", "owner-profile.json"), "utf8");
  assert.doesNotMatch(raw, /2026-01-01T00:00:00\.000Z/);
});

test("fingerprints change when — and only when — what the analyzer reads changes", () => {
  if (!profile.ok) return;
  const p = profile.value.projects[0];
  const fp = projectFingerprint(p);
  assert.equal(projectFingerprint({ ...p, themes: ["unrelated"] } as typeof p), fp);
  assert.notEqual(projectFingerprint({ ...p, evidence: [{ ...p.evidence[0], text: p.evidence[0].text + "!" }, ...p.evidence.slice(1)] }), fp);
  assert.notEqual(projectFingerprint({ ...p, name: p.name + " 2" }), fp);
});
