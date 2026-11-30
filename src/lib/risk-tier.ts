/**
 * Review risk tiers for issue submissions, derived from the category at read time.
 * No stored field is needed, so existing records and the schema stay unchanged.
 *
 * Tier A: routine service problems that need standard review.
 * Tier B: categories that often name people or institutions, or involve safety, so a
 *         moderator checks allegation wording and right of reply with extra care.
 *
 * Unknown or missing categories fall into Tier B, so new categories are reviewed
 * carefully until someone places them in Tier A on purpose.
 */
export type RiskTier = "A" | "B";

const standardReviewCategories: ReadonlySet<string> = new Set([
  "infrastructure",
  "transport",
  "water",
  "sanitation",
  "utilities",
  "environment",
]);

export function riskTierForIssueCategory(category: unknown): RiskTier {
  return typeof category === "string" && standardReviewCategories.has(category.trim().toLowerCase()) ? "A" : "B";
}

export const riskTierLabels: Record<RiskTier, string> = {
  A: "Tier A: standard review",
  B: "Tier B: review with extra care",
};

export const riskTierGuidance: Record<RiskTier, string> = {
  A: "Check the facts, location, evidence and privacy before approving.",
  B: "Check that allegations are written as what the citizen saw, not as proven fact. Look for named people or institutions and personal details. If someone is named, make sure they have a way to respond.",
};
