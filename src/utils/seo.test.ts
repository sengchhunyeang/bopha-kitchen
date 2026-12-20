import test from "node:test";
import assert from "node:assert/strict";
import { getPageFromPathname, getSeoMetadata, PAGE_PATHS } from "./seo.ts";

test("getPageFromPathname resolves home, menu, contact, and trailing slashes", () => {
  assert.equal(getPageFromPathname("/"), "home");
  assert.equal(getPageFromPathname(""), "home");
  assert.equal(getPageFromPathname("/menu"), "menu");
  assert.equal(getPageFromPathname("/menu/"), "menu");
  assert.equal(getPageFromPathname("/contact"), "contact");
  assert.equal(getPageFromPathname("/unknown"), "home");
});

test("getSeoMetadata returns distinct bilingual titles, descriptions, and paths", () => {
  for (const page of ["home", "menu", "contact"] as const) {
    const en = getSeoMetadata(page, "en");
    const km = getSeoMetadata(page, "km");
    assert.equal(en.path, PAGE_PATHS[page]);
    assert.equal(km.path, PAGE_PATHS[page]);
    assert.ok(en.title.includes("Bopha Kitchen"));
    assert.ok(km.title.includes("ផ្ទះបាយ បុប្ផា"));
    assert.ok(en.description.length > 40);
    assert.ok(km.description.length > 30);
  }
});
