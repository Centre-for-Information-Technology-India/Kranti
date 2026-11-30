import assert from "node:assert/strict";
import test from "node:test";

import { normalizeReferenceNumber, sameReferenceNumber } from "./reference-number";

test("real-looking reference numbers are kept as typed", () => {
  for (const value of ["DOPTG/E/2026/0012345", "RWD-MBN-2026-77", "BR/2026/00099", "12345678", "PG-2026.11 #45(A)"]) {
    assert.deepEqual(normalizeReferenceNumber(value), { ok: true, value }, value);
  }
});

test("spacing is tidied but the characters are not changed", () => {
  assert.deepEqual(normalizeReferenceNumber("   RWD  /MBN   2026-77  "), { ok: true, value: "RWD /MBN 2026-77" });
});

test("bad input is rejected with a message", () => {
  const bad: unknown[] = ["", "   ", "12", "ABCDEFGH", "<script>1234", "ref 1234\u0000", "A".repeat(65) + "1", null, undefined, 1234, {}];
  for (const value of bad) {
    const result = normalizeReferenceNumber(value);
    assert.equal(result.ok, false, String(value));
    if (!result.ok) assert.ok(result.error.length > 10);
  }
});

test("the longest allowed number is 64 characters", () => {
  assert.equal(normalizeReferenceNumber("1".repeat(64)).ok, true);
  assert.equal(normalizeReferenceNumber("1".repeat(65)).ok, false);
});

test("two numbers match when they differ only by case or spacing", () => {
  assert.equal(sameReferenceNumber("rwd/mbn 2026 77", "RWD/MBN 2026 77"), true);
  assert.equal(sameReferenceNumber("RWD/MBN/2026/77", "RWD/MBN/2026/78"), false);
});
