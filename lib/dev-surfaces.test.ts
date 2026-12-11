import { test } from "node:test";
import assert from "node:assert/strict";
import { devSurfacesEnabled, isDevOnlyPath } from "./dev-surfaces";
import { config } from "../proxy";

test("every /dev page and /api/dev route is classified as development-only", () => {
  for (const path of [
    "/dev",
    "/dev/",
    "/dev/opportunity-analysis",
    "/dev/evidence-match",
    "/api/dev",
    "/api/dev/analyze-experience",
    "/api/dev/analyze-glb",
    "/api/dev/list-opportunities",
    "/api/dev/match-full-library",
    "/api/dev/match-ocho-glb",
    "/api/dev/stage7-analyze",
    "/api/dev/stage7-match",
    "/api/dev/stage8-match-v3",
    "/api/dev/stage9-index",
    "/api/dev/stage9-retrieve",
    "/api/dev/stage9-retrieve-match",
    "/api/dev/validation-set",
    "/api/dev/experience/extract-cv",
    "/api/dev/experience/import-portfolio",
    "/api/dev/experience/apply",
  ]) {
    assert.equal(isDevOnlyPath(path), true, path);
  }
});

test("public routes are never classified as development-only", () => {
  for (const path of ["/", "/applications", "/applications/ashby:dev:1", "/profile", "/evidence", "/settings", "/developer", "/api/opportunities/intelligence", "/api/opportunities/search", "/api/applications/prepare-answer", "/api/developer"]) {
    assert.equal(isDevOnlyPath(path), false, path);
  }
});

test("development surfaces (incl. experience authoring) exist only in local development", () => {
  assert.equal(devSurfacesEnabled({ nodeEnv: "development" }), true);
  assert.equal(devSurfacesEnabled({ nodeEnv: "production" }), false);
  assert.equal(devSurfacesEnabled({ nodeEnv: "test" }), false);
  // Any Vercel deployment — Production or Preview — sets VERCEL=1; never authoring, even if NODE_ENV were development.
  assert.equal(devSurfacesEnabled({ nodeEnv: "production", vercel: "1" }), false);
  assert.equal(devSurfacesEnabled({ nodeEnv: "development", vercel: "1" }), false);
});

test("the proxy matcher covers both dev trees", () => {
  assert.deepEqual(config.matcher, ["/dev", "/dev/:path*", "/api/dev", "/api/dev/:path*"]);
});
