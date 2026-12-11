import { test } from "node:test";
import assert from "node:assert/strict";
import { countryCodeFromName, countryNameFromCode } from "./geography";

test("UK aliases all resolve to the same country code", () => {
  for (const name of ["United Kingdom", "UK", "uk", "GB", "gb", "Great Britain", "great britain"]) {
    assert.equal(countryCodeFromName(name), "gb", `expected "${name}" to resolve to gb`);
  }
});

test("does not conflate UK constituent nations with the country", () => {
  for (const name of ["England", "Scotland", "Wales", "Northern Ireland"]) {
    assert.equal(countryCodeFromName(name), null, `expected "${name}" to NOT resolve to a country code`);
  }
});

test("does not treat a region/preference as a country", () => {
  assert.equal(countryCodeFromName("Remote Europe"), null);
});

test("does not treat a city as a country", () => {
  for (const name of ["London", "Manchester", "Berlin"]) {
    assert.equal(countryCodeFromName(name), null, `expected city "${name}" to NOT resolve to a country code`);
  }
});

test("code and name round-trip", () => {
  assert.equal(countryCodeFromName("Germany"), "de");
  assert.equal(countryNameFromCode("de"), "Germany");
  assert.equal(countryNameFromCode("gb"), "United Kingdom");
});

test("unrecognised code falls back to its own upper-cased form rather than nothing", () => {
  assert.equal(countryNameFromCode("zz"), "ZZ");
});
