import { test } from "node:test";
import assert from "node:assert/strict";
import { Opportunity } from "@/lib/types";
import { normalizeCompany, preferAtsOverAdzuna } from "./dedupe";

function opp(overrides: Partial<Opportunity>): Opportunity {
  return {
    id: "x",
    source: "adzuna",
    sourceJobId: "x",
    title: "Senior Product Designer",
    company: "Acme",
    location: "London",
    locationCountryCode: "gb",
    locationLocality: "London",
    description: "x",
    descriptionType: "snippet",
    salaryMin: null,
    salaryMax: null,
    currency: null,
    salaryIsEstimate: false,
    workArrangement: null,
    createdAt: null,
    originalUrl: null,
    applicationUrl: null,
    sponsorshipStatus: "not_stated",
    ...overrides,
  };
}

test("same company + title + country: the Adzuna copy is replaced by the ATS listing", () => {
  const ats = opp({ id: "ashby:synthesia:1", source: "ashby", company: "Synthesia", title: "Product Designer, Enterprise (Staff-level / L6) ", descriptionType: "full" });
  const adz = opp({ id: "adzuna:9", company: "Synthesia", title: "Product Designer, Enterprise (Staff-level / L6)", locationLocality: "City of London" });
  const { opportunities, replaced } = preferAtsOverAdzuna([ats, adz]);
  assert.deepEqual(opportunities.map((o) => o.id), ["ashby:synthesia:1"]);
  assert.deepEqual(replaced, [{ adzunaId: "adzuna:9", atsId: "ashby:synthesia:1" }]);
});

test("company legal suffixes and punctuation are normalised", () => {
  assert.equal(normalizeCompany("Paddle.com Ltd"), normalizeCompany("Paddle.com"));
  const ats = opp({ id: "ashby:paddle:1", source: "ashby", company: "Paddle.com" });
  const adz = opp({ id: "adzuna:1", company: "Paddle.com Limited" });
  assert.equal(preferAtsOverAdzuna([ats, adz]).opportunities.length, 1);
});

test("conservative: different title, different company, or different country are all kept", () => {
  const ats = opp({ id: "greenhouse:monzo:1", source: "greenhouse", company: "Monzo", title: "Lead Product Designer" });
  const differentTitle = opp({ id: "adzuna:1", company: "Monzo", title: "Senior Product Designer" });
  const differentCompany = opp({ id: "adzuna:2", company: "Monzo Recruitment Partners", title: "Lead Product Designer" });
  const differentCountry = opp({ id: "adzuna:3", company: "Monzo", title: "Lead Product Designer", locationCountryCode: "de" });
  const noCompany = opp({ id: "adzuna:4", company: null, title: "Lead Product Designer" });
  const { opportunities, replaced } = preferAtsOverAdzuna([ats, differentTitle, differentCompany, differentCountry, noCompany]);
  assert.equal(opportunities.length, 5);
  assert.equal(replaced.length, 0);
});

test("never dedupes Adzuna-vs-Adzuna or ATS-vs-ATS", () => {
  const a1 = opp({ id: "adzuna:1" });
  const a2 = opp({ id: "adzuna:2" });
  const g1 = opp({ id: "greenhouse:a:1", source: "greenhouse" });
  const g2 = opp({ id: "greenhouse:a:2", source: "greenhouse" });
  assert.equal(preferAtsOverAdzuna([a1, a2]).opportunities.length, 2);
  // g1/g2 are both kept; a1/a2 match an ATS listing and are replaced.
  assert.deepEqual(preferAtsOverAdzuna([g1, g2, a1, a2]).opportunities.map((o) => o.id), ["greenhouse:a:1", "greenhouse:a:2"]);
});
