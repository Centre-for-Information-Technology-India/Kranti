import assert from "node:assert/strict";
import test from "node:test";

import { issueCategories } from "./issue-form";
import { findRejectionReasonTemplate, maxModerationReasonLength, rejectionReasonTemplates } from "./moderation-reasons";
import { riskTierForIssueCategory, riskTierGuidance, riskTierLabels } from "./risk-tier";

test("routine service categories get standard review", () => {
  for (const category of ["infrastructure", "transport", "water", "sanitation", "utilities", "environment"]) {
    assert.equal(riskTierForIssueCategory(category), "A", category);
  }
});

test("categories that name people or involve safety get extra care", () => {
  for (const category of ["corruption", "police", "education", "healthcare", "safety", "governance", "other"]) {
    assert.equal(riskTierForIssueCategory(category), "B", category);
  }
});

test("unknown, empty or non-string categories default to extra care", () => {
  for (const value of ["", "unknown", "WATER-ish", null, undefined, 7, {}]) {
    assert.equal(riskTierForIssueCategory(value), "B", String(value));
  }
  assert.equal(riskTierForIssueCategory("  Water "), "A", "case and spacing do not change the tier");
});

test("every issue category has a tier, label and guidance", () => {
  for (const category of issueCategories) {
    const tier = riskTierForIssueCategory(category);
    assert.ok(riskTierLabels[tier].length > 0);
    assert.ok(riskTierGuidance[tier].length > 0);
  }
});

test("rejection reason templates are unique, usable and within the reason limit", () => {
  const ids = rejectionReasonTemplates.map((template) => template.id);
  assert.equal(new Set(ids).size, ids.length, "template ids are unique");
  for (const template of rejectionReasonTemplates) {
    assert.ok(template.label.trim().length > 0);
    assert.ok(template.text.trim().length >= 20, `${template.id} says what to fix`);
    assert.ok(template.text.length <= maxModerationReasonLength);
  }
  assert.equal(findRejectionReasonTemplate("duplicate")?.id, "duplicate");
  assert.equal(findRejectionReasonTemplate("missing"), undefined);
});

test("reason templates never call an allegation true or false", () => {
  for (const template of rejectionReasonTemplates) {
    assert.doesNotMatch(template.text, /\b(false|fake|lie|lying|guilty|corrupt)\b/i, template.id);
  }
});
