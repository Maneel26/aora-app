import { test } from "node:test";
import assert from "node:assert/strict";
import { isAllowlistedDestination } from "./allowlist";

test("allows the two allowlisted domains directly", () => {
  assert.equal(isAllowlistedDestination("https://totaljobs.com/job/123"), true);
  assert.equal(isAllowlistedDestination("https://nijobs.com/job/123"), true);
});

test("allows real subdomains of allowlisted domains", () => {
  assert.equal(isAllowlistedDestination("https://www.totaljobs.com/job/senior-product-designer/acorn-job107993525"), true);
  assert.equal(isAllowlistedDestination("https://www.nijobs.com/job/senior-product-designer/ocho-job107904090"), true);
});

test("rejects a non-allowlisted destination, including known ad-network redirectors", () => {
  assert.equal(isAllowlistedDestination("https://click.appcast.io/track/xyz"), false);
  assert.equal(isAllowlistedDestination("https://www.ivyexec.com/job/123"), false);
  assert.equal(isAllowlistedDestination("https://careers.employer.com/job/123"), false);
});

test("does not match a domain that merely contains an allowlisted domain as a substring", () => {
  assert.equal(isAllowlistedDestination("https://nottotaljobs.com/job/123"), false);
  assert.equal(isAllowlistedDestination("https://totaljobs.com.evil.example/job/123"), false);
});

test("returns false for an unparseable URL instead of throwing", () => {
  assert.equal(isAllowlistedDestination("not a url"), false);
});
