/**
 * Owner tooling: keep lib/experience/owner-analyses.json in step with owner-profile.json.
 *
 *   npm run experience:check    — list projects whose analysis is stale or missing (no AI calls)
 *   npm run experience:analyse  — regenerate only those, with the unchanged Experience Analyzer
 *
 * Needs OPENAI_API_KEY in .env.local for `analyse`. Up-to-date analyses are never touched.
 */
import { staleProjectIds } from "@/lib/experience/fingerprint";
import { readOwnerAnalyses, readOwnerProfile, writeOwnerFiles } from "@/lib/experience/profile-file";
import { regenerateStaleAnalyses } from "@/lib/experience/regenerate";

async function main() {
  const checkOnly = process.argv.includes("--check");
  const [profile, analyses] = await Promise.all([readOwnerProfile(), readOwnerAnalyses()]);
  const stale = staleProjectIds(profile.projects, analyses.analyses);
  const orphans = analyses.analyses.filter((a) => !profile.projects.some((p) => p.id === a.projectId)).map((a) => a.projectId);
  const name = (id: string) => profile.projects.find((p) => p.id === id)?.name ?? id;

  if (stale.length === 0 && orphans.length === 0) {
    console.log(`All ${profile.projects.length} project analyses are up to date.`);
    return;
  }
  if (stale.length) console.log(`Stale or missing analysis: ${stale.map(name).join(", ")}`);
  if (orphans.length) console.log(`Analyses for removed projects: ${orphans.join(", ")}`);
  if (checkOnly) {
    console.log("Run `npm run experience:analyse` to regenerate them.");
    process.exitCode = 1;
    return;
  }
  if (!process.env.OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is missing — add it to .env.local.");
  console.log(`Analysing ${stale.length} project(s) with the Experience Analyzer…`);
  const next = await regenerateStaleAnalyses(profile, analyses);
  await writeOwnerFiles(profile, next.analyses);
  console.log(`Updated owner-analyses.json (${next.regenerated.map(name).join(", ") || "removed stale entries"}). Commit both owner files.`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
