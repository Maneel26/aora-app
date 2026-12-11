import { test } from "node:test";
import assert from "node:assert/strict";
import { findListedOpportunity, BoardOpportunities } from "./listed-opportunity";
import { Opportunity } from "@/lib/types";

const role = (id: string): Opportunity => ({
  id,
  source: "greenhouse",
  sourceJobId: id.slice("greenhouse:".length),
  title: "Product Designer",
  company: "Monzo",
  location: "London",
  locationCountryCode: "gb",
  locationLocality: "London",
  description: "Full description. We are unable to offer visa sponsorship for this role.",
  descriptionType: "full",
  salaryMin: null,
  salaryMax: null,
  currency: null,
  salaryIsEstimate: false,
  workArrangement: null,
  createdAt: null,
  originalUrl: "https://job-boards.greenhouse.io/monzo/jobs/1",
  applicationUrl: "https://job-boards.greenhouse.io/monzo/jobs/1",
  sponsorshipStatus: "not_stated",
});

function spyLoaders(result: Opportunity[] | Error) {
  const calls: string[] = [];
  const loader: BoardOpportunities = async (company) => {
    calls.push(`${company.ats}/${company.identifier}`);
    if (result instanceof Error) throw result;
    return result;
  };
  return { calls, loaders: { greenhouse: loader, ashby: loader, lever: loader, workable: loader } };
}

test("finds the server's own copy of a listed role", async () => {
  const { calls, loaders } = spyLoaders([role("greenhouse:monzo:1")]);
  const r = await findListedOpportunity("greenhouse:monzo:1", loaders);
  assert.equal(r.status, "found");
  assert.deepEqual(calls, ["greenhouse/monzo"]);
  // Same post-processing as discovery (explicit sponsorship statements are read).
  if (r.status === "found") assert.equal(r.opportunity.sponsorshipStatus, "unavailable");
});

test("a role missing from a successful board fetch is not_listed", async () => {
  const { loaders } = spyLoaders([role("greenhouse:monzo:1")]);
  assert.deepEqual(await findListedOpportunity("greenhouse:monzo:999", loaders), { status: "not_listed" });
});

test("a board that can't be reached is unavailable, not 'closed'", async () => {
  const { loaders } = spyLoaders(new Error("timeout"));
  assert.deepEqual(await findListedOpportunity("greenhouse:monzo:1", loaders), { status: "unavailable" });
});

test("unknown providers, unknown boards and Adzuna are refused without any fetch", async () => {
  const { calls, loaders } = spyLoaders([role("greenhouse:monzo:1")]);
  for (const id of ["adzuna:123", "greenhouse:not-a-registry-company:1", "smartrecruiters:acme:1", "http://169.254.169.254/x", "nonsense"]) {
    assert.deepEqual(await findListedOpportunity(id, loaders), { status: "unsupported" }, id);
  }
  assert.deepEqual(calls, []);
});
