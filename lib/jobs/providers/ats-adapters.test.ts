import { test } from "node:test";
import assert from "node:assert/strict";
import { adaptGreenhouseJob } from "./greenhouse";
import { adaptAshbyJob } from "./ashby";
import { adaptLeverPosting } from "./lever";

// Fixtures mirror the shapes of real responses captured from each documented public endpoint.

const monzo = { name: "Monzo", ats: "greenhouse" as const, identifier: "monzo" };
const granola = { name: "Granola", ats: "ashby" as const, identifier: "granola" };
const palantir = { name: "Palantir", ats: "lever" as const, identifier: "palantir" };

test("Greenhouse: full description, UK location, application URL, no inferred salary or work arrangement", () => {
  const o = adaptGreenhouseJob(
    {
      id: 8185694,
      title: "Lead Product Designer, Growth",
      absolute_url: "https://job-boards.greenhouse.io/monzo/jobs/8185694",
      location: { name: "Cardiff, London or Remote (UK)" },
      content: "&lt;p&gt;Salary £90,000 - £120,000. We can sponsor your visa.&lt;/p&gt;",
      first_published: "2026-09-09T10:00:00-04:00",
      pay_input_ranges: [],
    },
    monzo
  );
  assert.ok(o);
  assert.equal(o.id, "greenhouse:monzo:8185694");
  assert.equal(o.source, "greenhouse");
  assert.equal(o.company, "Monzo");
  assert.equal(o.descriptionType, "full");
  assert.equal(o.description, "Salary £90,000 - £120,000. We can sponsor your visa.");
  assert.equal(o.locationCountryCode, "gb");
  assert.equal(o.locationLocality, null, "multi-city — no single locality guessed");
  // Salary/sponsorship/remote only ever from structured fields — never read out of text.
  assert.equal(o.salaryMin, null);
  assert.equal(o.sponsorshipStatus, "not_stated");
  assert.equal(o.workArrangement, null);
  assert.equal(o.applicationUrl, "https://job-boards.greenhouse.io/monzo/jobs/8185694");
  assert.equal(o.createdAt, "2026-09-09T10:00:00-04:00");
});

test("Greenhouse: a single published pay range is kept; a non-UK job is excluded", () => {
  const withPay = adaptGreenhouseJob(
    { id: 1, title: "Product Designer", location: { name: "London" }, content: "&lt;p&gt;x&lt;/p&gt;", pay_input_ranges: [{ min_cents: 9000000, max_cents: 12000000, currency_type: "GBP" }] },
    monzo
  );
  assert.equal(withPay?.salaryMin, 90000);
  assert.equal(withPay?.salaryMax, 120000);
  assert.equal(withPay?.currency, "GBP");

  const twoRanges = adaptGreenhouseJob(
    { id: 2, title: "Product Designer", location: { name: "London" }, content: "x", pay_input_ranges: [{ min_cents: 1, max_cents: 2, currency_type: "USD" }, { min_cents: 3, max_cents: 4, currency_type: "GBP" }] },
    monzo
  );
  assert.equal(twoRanges?.salaryMin, null, "several ranges — never choose one");

  assert.equal(adaptGreenhouseJob({ id: 3, title: "Senior Product Designer", location: { name: "Dublin, Ireland" }, content: "x" }, monzo), null);
});

test("Ashby: structured workplace type, explicit annual salary, apply URL, UK via address country", () => {
  const o = adaptAshbyJob(
    {
      id: "0897636e",
      title: "Product Designer",
      location: "London",
      address: { postalAddress: { addressCountry: "United Kingdom" } },
      workplaceType: "OnSite",
      publishedAt: "2026-07-22T12:00:00.000+00:00",
      jobUrl: "https://jobs.ashbyhq.com/granola/0897636e",
      applyUrl: "https://jobs.ashbyhq.com/granola/0897636e/application",
      descriptionHtml: "<p>Full description</p>",
      shouldDisplayCompensationOnJobPostings: true,
      compensation: {
        compensationTiers: [
          {
            components: [
              { compensationType: "EquityPercentage", interval: "NONE" },
              { compensationType: "Salary", interval: "1 YEAR", currencyCode: "GBP", minValue: 110000, maxValue: 150000 },
            ],
          },
        ],
      },
    },
    granola
  );
  assert.ok(o);
  assert.equal(o.workArrangement, "Onsite");
  assert.deepEqual([o.salaryMin, o.salaryMax, o.currency], [110000, 150000, "GBP"]);
  assert.equal(o.applicationUrl, "https://jobs.ashbyhq.com/granola/0897636e/application");
  assert.equal(o.originalUrl, "https://jobs.ashbyhq.com/granola/0897636e");
  assert.equal(o.locationLocality, "London");
});

test("Ashby: compensation not displayed → no salary; Europe-only remote → excluded; explicit UK among EU countries → included", () => {
  const hidden = adaptAshbyJob(
    { id: "a", title: "Product Designer", location: "London", shouldDisplayCompensationOnJobPostings: false, compensation: { compensationTiers: [{ components: [{ compensationType: "Salary", interval: "1 YEAR", currencyCode: "GBP", minValue: 1, maxValue: 2 }] }] } },
    granola
  );
  assert.equal(hidden?.salaryMin, null);

  assert.equal(adaptAshbyJob({ id: "b", title: "Principal Product Designer", location: "Europe", workplaceType: "Remote" }, granola), null);

  const n8nStyle = adaptAshbyJob(
    { id: "c", title: "Senior/Staff Product Designer", location: "Germany", secondaryLocations: [{ location: "Portugal" }, { location: "United Kingdom" }], address: { postalAddress: { addressCountry: "Germany" } }, workplaceType: "Remote", descriptionPlain: "x" },
    granola
  );
  assert.ok(n8nStyle);
  assert.equal(n8nStyle.workArrangement, "Remote");
});

test("Lever: description + lists + additional kept in full; createdAt not trusted as a published date", () => {
  const o = adaptLeverPosting(
    {
      id: "2d8b7eaa",
      text: "Product Designer",
      categories: { location: "London, United Kingdom", allLocations: ["London, United Kingdom"] },
      country: "GB",
      workplaceType: "hybrid",
      description: "<div>Intro paragraph</div>",
      lists: [{ text: "What We Require", content: "<li>Portfolio</li><li>Figma</li>" }],
      additional: "<div>Closing</div>",
      hostedUrl: "https://jobs.lever.co/palantir/2d8b7eaa",
      applyUrl: "https://jobs.lever.co/palantir/2d8b7eaa/apply",
    },
    palantir
  );
  assert.ok(o);
  assert.ok(o.description?.includes("Intro paragraph"));
  assert.ok(o.description?.includes("What We Require"));
  assert.ok(o.description?.includes("- Figma"));
  assert.ok(o.description?.includes("Closing"));
  assert.equal(o.workArrangement, "Hybrid");
  assert.equal(o.createdAt, null);
  assert.equal(o.applicationUrl, "https://jobs.lever.co/palantir/2d8b7eaa/apply");
  assert.equal(o.salaryMin, null);
});

test("Lever: 'unspecified' workplace type stays null; non-UK posting excluded", () => {
  const o = adaptLeverPosting({ id: "x", text: "Product Designer", categories: { location: "London" }, country: "GB", workplaceType: "unspecified", description: "x" }, palantir);
  assert.equal(o?.workArrangement, null);
  assert.equal(adaptLeverPosting({ id: "y", text: "Product Designer", categories: { location: "New York, NY" }, country: "US" }, palantir), null);
});

test("Greenhouse: board-level offices never make a Dublin posting UK-eligible (real Fin case)", () => {
  const dublin = { id: 4, title: "Senior Product Designer", location: { name: "Dublin, Ireland" }, content: "x", offices: [{ name: "Dublin, Ireland" }, { name: "London, England" }] };
  assert.equal(adaptGreenhouseJob(dublin as Parameters<typeof adaptGreenhouseJob>[0], monzo), null);
});

test("Workable: full description, UK location, publication date, remote only when stated, no salary", async () => {
  const { adaptWorkableJob } = await import("./workable");
  const zoopla = { name: "Zoopla", ats: "workable" as const, identifier: "zoopla" };
  const o = adaptWorkableJob(
    {
      title: "Senior Product Designer - Consumer (B2C)",
      shortcode: "2619A19D14",
      telecommuting: false,
      url: "https://apply.workable.com/j/2619A19D14",
      application_url: "https://apply.workable.com/j/2619A19D14/apply",
      published_on: "2026-08-25",
      locations: [{ country: "United Kingdom", countryCode: "GB", city: "London", region: "England", hidden: false }],
      description: "<h3>Who We Are</h3><p>Zoopla is a leading UK property website.</p>",
    },
    zoopla
  );
  assert.ok(o);
  assert.equal(o.id, "workable:zoopla:2619A19D14");
  assert.equal(o.descriptionType, "full");
  assert.equal(o.createdAt, "2026-08-25");
  assert.equal(o.workArrangement, null, "telecommuting:false is not read as On-site");
  assert.equal(o.salaryMin, null);
  assert.equal(o.applicationUrl, "https://apply.workable.com/j/2619A19D14/apply");
  assert.equal(o.locationLocality, "London");

  const remote = adaptWorkableJob({ shortcode: "X", title: "Product Designer", telecommuting: true, locations: [{ country: "United Kingdom", countryCode: "GB" }] }, zoopla);
  assert.equal(remote?.workArrangement, "Remote");
  assert.equal(adaptWorkableJob({ shortcode: "Y", title: "Product Designer", locations: [{ country: "Greece", countryCode: "GR", city: "Athens" }] }, zoopla), null);
});

test("Lever EU accounts are queried on api.eu.lever.co", async () => {
  const { leverBoardUrl } = await import("./lever");
  assert.equal(leverBoardUrl({ name: "Numan", ats: "lever", identifier: "numan", region: "eu" }), "https://api.eu.lever.co/v0/postings/numan?mode=json");
  assert.equal(leverBoardUrl(palantir), "https://api.lever.co/v0/postings/palantir?mode=json");
});
