import { test } from "node:test";
import assert from "node:assert/strict";
import { enrichOpportunity } from "./enrich-opportunity";
import { Opportunity } from "@/lib/types";

let nextId = 0;
function makeOpportunity(overrides: Partial<Opportunity> = {}): Opportunity {
  nextId += 1;
  return {
    id: `adzuna:test-${nextId}`,
    source: "adzuna",
    sourceJobId: String(nextId),
    title: "Senior Product Designer",
    company: "Acme",
    location: "London",
    locationCountryCode: "gb",
    locationLocality: "London",
    description: "a".repeat(500), // matches Adzuna's real 500-char cap
    descriptionType: "snippet",
    salaryMin: null,
    salaryMax: null,
    currency: null,
    salaryIsEstimate: false,
    workArrangement: null,
    createdAt: null,
    originalUrl: "https://www.adzuna.co.uk/jobs/land/ad/12345",
    applicationUrl: null,
    sponsorshipStatus: "not_stated",
    ...overrides,
  };
}

const landPage = (destination: string) => `<html><head><meta http-equiv="refresh" content="5; url=${destination}"></head></html>`;

// Repeated enough times that the CLEANED plain text (after tags are stripped) still comfortably
// clears the acceptance ratio against a 500-char Adzuna excerpt (needs >650 chars post-cleaning).
const RICH_DESCRIPTION =
  "<p>We are looking for a Senior Product Designer to own the end-to-end experience.</p><ul><li>Figma-led design work</li><li>Owns the design system</li></ul>".repeat(
    10
  );

function jobPostingPage(title: string, description: string): string {
  return `<html><head><script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "JobPosting", title, description })}</script></head></html>`;
}

type MockRoute = { ok: boolean; body: string };

/** Installs a fetch stub keyed by exact URL for the duration of `run`, then restores the real fetch. Returns how many fetch calls were made. */
async function withMockedFetch(routes: Record<string, MockRoute>, run: () => Promise<void>): Promise<number> {
  const original = globalThis.fetch;
  let callCount = 0;
  globalThis.fetch = (async (url: string | URL) => {
    callCount += 1;
    const route = routes[String(url)];
    if (!route) throw new Error(`unexpected fetch: ${url}`);
    return { ok: route.ok, text: async () => route.body } as unknown as Response;
  }) as typeof fetch;

  try {
    await run();
  } finally {
    globalThis.fetch = original;
  }
  return callCount;
}

test("successful enrichment: allowlisted destination with a valid, substantially richer JobPosting", async () => {
  const opportunity = makeOpportunity();
  const destination = "https://www.totaljobs.com/job/senior-product-designer/acme-job1";

  await withMockedFetch(
    {
      [opportunity.originalUrl!]: { ok: true, body: landPage(destination) },
      [destination]: { ok: true, body: jobPostingPage("Senior Product Designer", RICH_DESCRIPTION) },
    },
    async () => {
      const result = await enrichOpportunity(opportunity);
      assert.equal(result.source, "structured_listing");
      assert.equal(result.completeness, "full");
      assert.equal(result.sourceUrl, destination);
      assert.ok(result.text.length > (opportunity.description ?? "").length);
      assert.ok(!result.text.includes("<"), "should be clean plain text, no HTML tags");
    }
  );
});

test("no originalUrl: falls back to Adzuna immediately, without any fetch", async () => {
  const opportunity = makeOpportunity({ originalUrl: null });
  const callCount = await withMockedFetch({}, async () => {
    const result = await enrichOpportunity(opportunity);
    assert.equal(result.source, "adzuna");
    assert.equal(result.completeness, "partial");
    assert.equal(result.text, opportunity.description);
  });
  assert.equal(callCount, 0);
});

test("redirect resolves to a non-allowlisted destination: falls back to Adzuna", async () => {
  const opportunity = makeOpportunity();
  await withMockedFetch(
    { [opportunity.originalUrl!]: { ok: true, body: landPage("https://click.appcast.io/track/xyz") } },
    async () => {
      const result = await enrichOpportunity(opportunity);
      assert.equal(result.source, "adzuna");
      assert.equal(result.completeness, "partial");
    }
  );
});

test("destination page fetch fails (non-ok): falls back to Adzuna, no exception escapes", async () => {
  const opportunity = makeOpportunity();
  const destination = "https://www.nijobs.com/job/senior-product-designer/acme-job2";
  await withMockedFetch(
    {
      [opportunity.originalUrl!]: { ok: true, body: landPage(destination) },
      [destination]: { ok: false, body: "" },
    },
    async () => {
      const result = await enrichOpportunity(opportunity);
      assert.equal(result.source, "adzuna");
    }
  );
});

test("destination page has no JobPosting JSON-LD: falls back to Adzuna", async () => {
  const opportunity = makeOpportunity();
  const destination = "https://www.totaljobs.com/job/senior-product-designer/acme-job3";
  await withMockedFetch(
    {
      [opportunity.originalUrl!]: { ok: true, body: landPage(destination) },
      [destination]: { ok: true, body: "<html><body>No structured data</body></html>" },
    },
    async () => {
      const result = await enrichOpportunity(opportunity);
      assert.equal(result.source, "adzuna");
    }
  );
});

test("structured description shorter than the Adzuna excerpt fails acceptance and falls back", async () => {
  const opportunity = makeOpportunity({ description: "a".repeat(500) });
  const destination = "https://www.totaljobs.com/job/senior-product-designer/acme-job4";
  await withMockedFetch(
    {
      [opportunity.originalUrl!]: { ok: true, body: landPage(destination) },
      [destination]: { ok: true, body: jobPostingPage("Senior Product Designer", "Too short.") },
    },
    async () => {
      const result = await enrichOpportunity(opportunity);
      assert.equal(result.source, "adzuna");
      assert.equal(result.completeness, "partial");
    }
  );
});

test("network/extraction failure (thrown error) falls back to Adzuna rather than propagating", async () => {
  const opportunity = makeOpportunity();
  const original = globalThis.fetch;
  globalThis.fetch = (async () => {
    throw new Error("simulated network failure");
  }) as typeof fetch;

  try {
    const result = await enrichOpportunity(opportunity);
    assert.equal(result.source, "adzuna");
    assert.equal(result.completeness, "partial");
  } finally {
    globalThis.fetch = original;
  }
});

test("successful enrichment is cached: a second call for the same opportunity does not re-fetch", async () => {
  const opportunity = makeOpportunity();
  const destination = "https://www.totaljobs.com/job/senior-product-designer/acme-job5";

  const callCount = await withMockedFetch(
    {
      [opportunity.originalUrl!]: { ok: true, body: landPage(destination) },
      [destination]: { ok: true, body: jobPostingPage("Senior Product Designer", RICH_DESCRIPTION) },
    },
    async () => {
      const first = await enrichOpportunity(opportunity);
      const second = await enrichOpportunity(opportunity);
      assert.deepEqual(second, first);
    }
  );
  // Exactly 2 fetches total (land page + destination page) across BOTH calls — the second
  // enrichOpportunity() call must be served entirely from cache.
  assert.equal(callCount, 2);
});

test("failed enrichment is negative-cached: a second call for the same opportunity does not re-fetch", async () => {
  const opportunity = makeOpportunity();
  const callCount = await withMockedFetch(
    { [opportunity.originalUrl!]: { ok: true, body: landPage("https://click.appcast.io/track/xyz") } },
    async () => {
      await enrichOpportunity(opportunity);
      await enrichOpportunity(opportunity);
    }
  );
  // Exactly 1 fetch total (the land page) across BOTH calls — the second call must be served from
  // the negative cache, not re-resolve the redirect.
  assert.equal(callCount, 1);
});

test("full provider description (ATS): used as-is, marked full, and nothing is fetched", async () => {
  const opportunity = makeOpportunity({
    source: "greenhouse",
    description: "A complete ATS job description. ".repeat(100),
    descriptionType: "full",
    originalUrl: "https://job-boards.greenhouse.io/acme/jobs/1",
  });
  const callCount = await withMockedFetch({}, async () => {
    const result = await enrichOpportunity(opportunity);
    assert.equal(result.source, "provider");
    assert.equal(result.completeness, "full");
    assert.equal(result.text, opportunity.description);
    assert.equal(result.sourceUrl, opportunity.originalUrl);
  });
  assert.equal(callCount, 0);
});

test("non-Adzuna source without a full description: never runs the Adzuna redirect pipeline", async () => {
  const opportunity = makeOpportunity({ source: "ashby", description: null, descriptionType: null, originalUrl: "https://jobs.ashbyhq.com/acme/1" });
  const callCount = await withMockedFetch({}, async () => {
    const result = await enrichOpportunity(opportunity);
    assert.equal(result.source, "provider");
    assert.equal(result.completeness, "partial");
  });
  assert.equal(callCount, 0);
});
