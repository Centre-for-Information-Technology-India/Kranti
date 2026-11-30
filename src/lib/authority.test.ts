import assert from "node:assert/strict";
import test from "node:test";

import { authorityDocument, authorityInputSchema, publicAuthority, staffAuthority } from "./authority";

const now = new Date("2026-11-27T10:00:00Z");

const valid = {
  name: "Synthetic Rural Works Office",
  state: "Bihar",
  district: "Madhubani",
  categories: ["rural_roads", "infrastructure"],
  authorityType: "Works department",
  officeAddress: "Synthetic address",
  portalUrl: "https://example.test/portal",
  channels: ["online", "in_person"],
  sourceUrl: "https://example.test/official-page",
  verifiedAt: "2026-11-20",
};

test("a complete entry is accepted and becomes an inactive document", () => {
  const parsed = authorityInputSchema(now).safeParse(valid);
  assert.equal(parsed.success, true);
  if (!parsed.success) return;
  const document = authorityDocument(parsed.data, "synthetic_admin");
  assert.equal(document.active, false, "new entries start inactive");
  assert.equal(document.verified_by, "synthetic_admin");
  assert.equal(document.categories, "rural_roads,infrastructure");
  assert.equal(document.channels, "online,in_person");
  assert.equal(document.verified_at, "2026-11-19T18:30:00.000Z", "the date is midnight in India");
  assert.equal(document.officer_title, null);
});

test("a source link and a verification date are required", () => {
  const without = (key: string) => Object.fromEntries(Object.entries(valid).filter(([name]) => name !== key));
  assert.equal(authorityInputSchema(now).safeParse(without("sourceUrl")).success, false);
  assert.equal(authorityInputSchema(now).safeParse(without("verifiedAt")).success, false);
});

test("unsafe links are refused", () => {
  for (const bad of ["javascript:alert(1)", "data:text/html,x", "ftp://example.test/x", "not a url", ""]) {
    assert.equal(authorityInputSchema(now).safeParse({ ...valid, sourceUrl: bad }).success, false, `source ${bad}`);
    assert.equal(authorityInputSchema(now).safeParse({ ...valid, portalUrl: bad }).success, false, `portal ${bad}`);
  }
});

test("the verification date must be a real past or current date", () => {
  for (const bad of ["2026-11-28", "2027-01-01", "2026-02-30", "27-11-2026", "yesterday", ""]) {
    assert.equal(authorityInputSchema(now).safeParse({ ...valid, verifiedAt: bad }).success, false, bad);
  }
  assert.equal(authorityInputSchema(now).safeParse({ ...valid, verifiedAt: "2026-11-27" }).success, true);
});

test("the date follows the India calendar day", () => {
  // 20:00 UTC on 26 November is already 27 November in India.
  const lateUtc = new Date("2026-11-26T20:00:00Z");
  assert.equal(authorityInputSchema(lateUtc).safeParse({ ...valid, verifiedAt: "2026-11-27" }).success, true);
  assert.equal(authorityInputSchema(lateUtc).safeParse({ ...valid, verifiedAt: "2026-11-28" }).success, false);
});

test("categories, channels and lengths are bounded", () => {
  assert.equal(authorityInputSchema(now).safeParse({ ...valid, categories: [] }).success, false);
  assert.equal(authorityInputSchema(now).safeParse({ ...valid, categories: ["Rural Roads"] }).success, false);
  assert.equal(authorityInputSchema(now).safeParse({ ...valid, channels: [] }).success, false);
  assert.equal(authorityInputSchema(now).safeParse({ ...valid, channels: ["fax"] }).success, false);
  assert.equal(authorityInputSchema(now).safeParse({ ...valid, name: "ab" }).success, false);
  assert.equal(authorityInputSchema(now).safeParse({ ...valid, name: "x".repeat(256) }).success, false);
});

test("duplicate categories and channels are stored once", () => {
  const parsed = authorityInputSchema(now).parse({ ...valid, categories: ["rural_roads", "rural_roads"], channels: ["online", "online"] });
  const document = authorityDocument(parsed, "synthetic_admin");
  assert.equal(document.categories, "rural_roads");
  assert.equal(document.channels, "online");
});

test("citizens see fixed public fields and never who checked the entry", () => {
  const stored = {
    $id: "synthetic-authority",
    ...authorityDocument(authorityInputSchema(now).parse(valid), "synthetic_admin"),
    active: true,
    private_note: "internal only",
    $permissions: [],
  };
  const publicView = publicAuthority(stored);
  assert.deepEqual(Object.keys(publicView).sort(), [
    "authorityType", "categories", "channels", "district", "grievanceContact", "id", "name", "officeAddress",
    "officerTitle", "portalUrl", "sourceUrl", "state", "verifiedAt",
  ]);
  assert.doesNotMatch(JSON.stringify(publicView), /synthetic_admin|internal only|permissions|active/);
  assert.deepEqual(publicView.categories, ["rural_roads", "infrastructure"]);
  assert.equal(staffAuthority(stored).verifiedBy, "synthetic_admin");
  assert.equal(staffAuthority(stored).active, true);
});

test("odd stored values do not break the public view", () => {
  const view = publicAuthority({ $id: 5, name: null, categories: undefined, channels: 7 });
  assert.equal(view.id, "");
  assert.deepEqual(view.categories, []);
  assert.deepEqual(view.channels, []);
});
