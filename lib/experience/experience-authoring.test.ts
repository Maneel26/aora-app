import { test } from "node:test";
import assert from "node:assert/strict";
import { experienceProfile } from "./profile";
import { initialProjects } from "@/lib/experience-data";
import { seedExperienceAnalyses } from "@/lib/experience-analysis/seed-data";
import { validateOwnerProfile } from "./validate-profile";
import { applyEdits, applyReview } from "./apply-review";
import { regenerateStaleAnalyses } from "./regenerate";
import { projectFingerprint } from "./fingerprint";
import { suggestExistingProject } from "./merge";
import { statementSourceLabel } from "./source-label";
import { parseApplyRequest } from "./apply-request";

test("seed projects still in the owner profile keep their statements; unchanged ones keep their analyses", () => {
  const byId = new Map(experienceProfile.projects.map((p) => [p.id, p]));
  for (const seed of initialProjects) {
    const p = byId.get(seed.id);
    // The owner may deliberately remove a whole project (My experience → Edit project → remove);
    // a project that remains must still carry every original statement, verbatim.
    if (!p) continue;
    for (const s of seed.evidence) assert.equal(p!.evidence.find((e) => e.id === s.id)?.text, s.text, s.id);
    for (const s of seed.outcomes) assert.equal(p!.outcomes.find((o) => o.id === s.id)?.text, s.text, s.id);
  }
  for (const a of seedExperienceAnalyses) {
    const project = experienceProfile.projects.find((p) => p.id === a.projectId);
    if (!project) continue;
    const seedProject = initialProjects.find((p) => p.id === a.projectId)!;
    if (projectFingerprint(project) === projectFingerprint(seedProject)) {
      assert.deepEqual(experienceProfile.analyses.find((x) => x.projectId === a.projectId)!.capabilities, a.capabilities);
    }
  }
});

const base = { version: 2, updatedAt: null, sources: { cv: null, portfolios: [] }, projects: initialProjects };

test("profile validation rejects malformed or oversized profiles", () => {
  assert.equal(validateOwnerProfile(base).ok, true);
  assert.equal(validateOwnerProfile({ ...base, version: 1 }).ok, false);
  assert.equal(validateOwnerProfile({ ...base, projects: [] }).ok, false);
  const dup = { ...initialProjects[0], evidence: [initialProjects[0].evidence[0], initialProjects[0].evidence[0]] };
  assert.equal(validateOwnerProfile({ ...base, projects: [dup] }).ok, false);
  const long = { ...initialProjects[0], evidence: [{ ...initialProjects[0].evidence[0], text: "x".repeat(601) }] };
  assert.equal(validateOwnerProfile({ ...base, projects: [long] }).ok, false);
  const badSource = { ...initialProjects[0], evidence: [{ ...initialProjects[0].evidence[0], sourceType: "linkedin" }] };
  assert.equal(validateOwnerProfile({ ...base, projects: [badSource] }).ok, false);
  assert.equal(validateOwnerProfile({ ...base, sources: { cv: null, portfolios: [{ url: "http://insecure.example", addedAt: null, pages: [] }] } }).ok, false);
  assert.equal(validateOwnerProfile({ ...base, sources: { cv: { label: "Emmanuel Edokpa — Product Designer", updatedAt: null }, portfolios: [] } }).ok, false, "CV needs a version");
  const full = validateOwnerProfile({
    ...base,
    sources: {
      cv: { label: "Emmanuel Edokpa — Product Designer", version: "October 2026", fileName: "cv.pdf", updatedAt: "2026-10-01T00:00:00.000Z" },
      portfolios: [
        { url: "https://www.edokpa.com/", addedAt: null, pages: [{ url: "https://www.edokpa.com/ledger-case-study", title: "Ledger+ case study", importedAt: null }] },
        { url: "https://dribbble.com/maneel", label: "Dribbble", addedAt: null, pages: [] },
      ],
    },
  });
  assert.equal(full.ok, true, "CV version + several portfolios with pages");
});

let n = 0;
const newId = (prefix: string) => `${prefix}-t${++n}`;

test("approving into an existing project is additive: nothing already there changes", () => {
  const ledger = initialProjects.find((p) => p.id === "ledger-plus")!;
  const { projects, changedProjectIds } = applyReview(
    { projects: initialProjects },
    [{ target: { kind: "existing", projectId: "ledger-plus" }, sourceType: "cv", sourceDetail: "Northbank", statements: [{ kind: "evidence", text: " Ran usability tests. ", sourceExcerpt: "Ran usability tests" }] }],
    { now: "2026-09-29T00:00:00.000Z", newId }
  );
  const updated = projects.find((p) => p.id === "ledger-plus")!;
  assert.deepEqual(changedProjectIds, ["ledger-plus"]);
  assert.deepEqual(updated.evidence.slice(0, ledger.evidence.length), ledger.evidence);
  assert.deepEqual(updated.outcomes, ledger.outcomes);
  const added = updated.evidence.at(-1)!;
  assert.equal(added.text, "Ran usability tests.");
  assert.equal(added.sourceType, "cv");
  assert.equal(added.sourceDetail, "Northbank");
  assert.equal(added.sourceExcerpt, "Ran usability tests");
  // Input untouched.
  assert.equal(initialProjects.find((p) => p.id === "ledger-plus")!.evidence.length, ledger.evidence.length);
});

test("Create as new makes one project; Ignore and unapproved statements add nothing", () => {
  const { projects, changedProjectIds } = applyReview(
    { projects: initialProjects },
    [
      { target: { kind: "new", name: "Clink", product: "Sobriety support app." }, sourceType: "portfolio", sourceDetail: "Clink case study", statements: [{ kind: "evidence", text: "Designed the check-in flow." }, { kind: "outcome", text: "Reached 1,000 users." }] },
      { target: { kind: "ignore" }, sourceType: "cv", statements: [{ kind: "evidence", text: "Something" }] },
      { target: { kind: "existing", projectId: "quiet" }, sourceType: "cv", statements: [] },
    ],
    { newId }
  );
  assert.equal(projects.length, initialProjects.length + 1);
  assert.deepEqual(changedProjectIds, ["clink"]);
  const clink = projects.find((p) => p.id === "clink")!;
  assert.equal(clink.evidence.length, 1);
  assert.equal(clink.outcomes.length, 1);
  assert.equal(clink.originSourceType, "portfolio");
});

test("a new project needs a name and at least one evidence statement; unknown targets are refused", () => {
  assert.throws(() => applyReview({ projects: initialProjects }, [{ target: { kind: "new", name: " ", product: "" }, sourceType: "user_provided", statements: [{ kind: "evidence", text: "x" }] }]));
  assert.throws(() => applyReview({ projects: initialProjects }, [{ target: { kind: "new", name: "Only outcomes", product: "" }, sourceType: "user_provided", statements: [{ kind: "outcome", text: "x" }] }]));
  assert.throws(() => applyReview({ projects: initialProjects }, [{ target: { kind: "existing", projectId: "nope" }, sourceType: "cv", statements: [{ kind: "evidence", text: "x" }] }]));
});

test("merge suggestions are deterministic and conservative", () => {
  const projects = initialProjects.map(({ id, name }) => ({ id, name }));
  assert.equal(suggestExistingProject({ name: "Ledger+", context: "", texts: [] }, projects), "ledger-plus");
  assert.equal(suggestExistingProject({ name: "Ledger+ by Northbank mobile app", context: "", texts: [] }, projects), "ledger-plus");
  assert.equal(suggestExistingProject({ name: "Northbank", context: "Led design for Ledger+, a savings product.", texts: [] }, projects), "ledger-plus");
  assert.equal(suggestExistingProject({ name: "Clink", context: "Sobriety app", texts: ["Designed check-ins"] }, projects), null);
  // Ambiguous (mentions two) → no suggestion rather than a guess.
  assert.equal(suggestExistingProject({ name: "Agency", context: "Worked on Quiet and Montech", texts: [] }, projects), null);
});

test("source labels show where every trusted statement came from", () => {
  assert.equal(statementSourceLabel({ sourceType: "user_provided" }), "Manual");
  assert.equal(statementSourceLabel({ sourceType: "cv", sourceDetail: "Enyata" }), "CV · Enyata");
  assert.equal(statementSourceLabel({ sourceType: "portfolio", sourceDetail: "Ledger+ case study" }), "Portfolio · Ledger+ case study");
});

test("the apply request is bounded and typed", () => {
  const ok = parseApplyRequest(JSON.stringify({ decisions: [{ target: { kind: "new", name: "A", product: "" }, sourceType: "user_provided", statements: [{ kind: "evidence", text: "Did it" }] }] }));
  assert.equal(ok.ok, true);
  assert.equal(parseApplyRequest("x".repeat(250_001)).ok, false);
  assert.equal(parseApplyRequest(JSON.stringify({ decisions: [{ target: { kind: "new", name: "A", product: "" }, sourceType: "linkedin", statements: [] }] })).ok, false);
  assert.equal(parseApplyRequest(JSON.stringify({ decisions: [{ target: { kind: "new", name: "A", product: "" }, sourceType: "cv", statements: [{ kind: "evidence", text: "x".repeat(601) }] }] })).ok, false);
  assert.equal(parseApplyRequest(JSON.stringify({ decisions: [], portfolio: { url: "http://edokpa.com" } })).ok, false);
  assert.equal(parseApplyRequest(JSON.stringify({ decisions: [], portfolio: { url: "https://www.edokpa.com" } })).ok, true);
  assert.equal(parseApplyRequest(JSON.stringify({ decisions: [], cv: { label: "x", fileName: "cv.pdf" } })).ok, false, "CV needs a version");
  assert.equal(parseApplyRequest(JSON.stringify({ decisions: [], edits: [{ projectId: "quiet", evidence: [{ text: "x".repeat(601) }] }] })).ok, false);
});

test("manual edits keep provenance of existing statements; new ones are Manual; removal only when asked", () => {
  const cvStatement = { id: "quiet-evidence-cv1", text: "Old text", sourceType: "cv" as const, sourceDetail: "Enyata", sourceExcerpt: "Old text", addedAt: "2026-09-01T00:00:00.000Z" };
  const projects = initialProjects.map((p) => (p.id === "quiet" ? { ...p, evidence: [...p.evidence, cvStatement] } : p));
  const { projects: next, changedProjectIds } = applyEdits(
    projects,
    [{ projectId: "quiet", evidence: [{ id: "quiet-evidence-cv1", text: "New text" }, { text: "Added by hand." }] }],
    { now: "2026-10-01T00:00:00.000Z", newId }
  );
  const quiet = next.find((p) => p.id === "quiet")!;
  assert.deepEqual(changedProjectIds, ["quiet"]);
  assert.deepEqual(quiet.evidence[0], { ...cvStatement, text: "New text" });
  assert.equal(quiet.evidence[1].sourceType, "user_provided");
  assert.equal(quiet.evidence.length, 2, "statements left out of the edit are removed — explicitly");
  assert.equal(next.length, projects.length);
  assert.equal(applyEdits(projects, [{ projectId: "montech", remove: true }]).projects.some((p) => p.id === "montech"), false);
  assert.throws(() => applyEdits(projects, [{ projectId: "quiet", evidence: [] }]), /needs at least one evidence/);
  assert.throws(() => applyEdits(projects, [{ projectId: "quiet", evidence: [{ id: "not-real", text: "x" }] }]));
});

test("regeneration re-analyses only stale/missing projects and drops removed ones", async () => {
  const projects = initialProjects.slice(0, 3).map((p) => (p.id === "quiet" ? { ...p, product: "Changed description" } : p));
  const current = {
    version: 1 as const,
    generatedAt: null,
    analyses: seedExperienceAnalyses.map((a) => ({ ...a, statementsFingerprint: projectFingerprint(initialProjects.find((p) => p.id === a.projectId)!) })),
  };
  const analysed: string[] = [];
  const fakeAnalyze = async (p: (typeof projects)[number]) => {
    analysed.push(p.id);
    return { ...seedExperienceAnalyses.find((a) => a.projectId === p.id)!, analyzedAt: "fresh" };
  };
  const { analyses, regenerated } = await regenerateStaleAnalyses({ version: 2, updatedAt: null, sources: { cv: null, portfolios: [] }, projects }, current, fakeAnalyze);
  assert.deepEqual(regenerated, ["quiet"]);
  assert.deepEqual(analysed, ["quiet"]);
  assert.deepEqual(analyses.analyses.map((a) => a.projectId), ["ledger-plus", "glb-product-shots", "quiet"], "montech (removed) dropped");
  assert.equal(analyses.analyses.find((a) => a.projectId === "quiet")!.statementsFingerprint, projectFingerprint(projects[2]));
  assert.equal(analyses.analyses.find((a) => a.projectId === "ledger-plus")!.analyzedAt, current.analyses[0].analyzedAt, "up-to-date analyses untouched");
});
