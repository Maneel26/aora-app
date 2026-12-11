import { test } from "node:test";
import assert from "node:assert/strict";
import { applicationDestinationLine, applicationStage } from "./destination";
import { OpportunitySnapshot } from "./types";

function snapshot(source: string, applicationUrl: string | null): OpportunitySnapshot {
  return {
    id: `${source}:x`,
    title: "Product Designer",
    company: "Acme",
    location: "London",
    source,
    salaryMin: null,
    salaryMax: null,
    currency: null,
    salaryIsEstimate: false,
    originalUrl: null,
    applicationUrl,
    createdAt: null,
    description: null,
    descriptionType: null,
  };
}

test("destination line names the ATS from the application URL's host", () => {
  assert.equal(applicationDestinationLine(snapshot("greenhouse", "https://job-boards.greenhouse.io/monzo/jobs/8185694")), "Opens application on Greenhouse");
  assert.equal(applicationDestinationLine(snapshot("ashby", "https://jobs.ashbyhq.com/granola/1/application")), "Opens application on Ashby");
  assert.equal(applicationDestinationLine(snapshot("lever", "https://jobs.lever.co/palantir/1/apply")), "Opens application on Lever");
});

test("an ATS listing whose URL is on the employer's own domain says so (real Stripe case)", () => {
  assert.equal(applicationDestinationLine(snapshot("greenhouse", "https://stripe.com/jobs/search?gh_jid=7954118")), "Opens the employer's application page");
});

test("no application URL, a malformed one, or a non-ATS source → no destination claim", () => {
  assert.equal(applicationDestinationLine(snapshot("adzuna", null)), null);
  assert.equal(applicationDestinationLine(snapshot("greenhouse", "not a url")), null);
  assert.equal(applicationDestinationLine(snapshot("adzuna", "https://www.adzuna.co.uk/jobs/details/1")), null);
});

test("stage is derived from status + applicationOpenedAt", () => {
  assert.equal(applicationStage({ status: "interested", applicationOpenedAt: null }), "interested");
  assert.equal(applicationStage({ status: "interested", applicationOpenedAt: "2026-09-28T10:00:00Z" }), "application_opened");
  assert.equal(applicationStage({ status: "applied", applicationOpenedAt: "2026-09-28T10:00:00Z" }), "applied");
  assert.equal(applicationStage({ status: "applied", applicationOpenedAt: null }), "applied");
  assert.equal(applicationStage({ status: "none", applicationOpenedAt: null }), null);
});
