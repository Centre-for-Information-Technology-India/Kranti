/**
 * Reusable rejection reasons for moderators. Each one tells the citizen what to fix,
 * and avoids judging whether an allegation is true.
 */
export interface ModerationReasonTemplate {
  id: string;
  label: string;
  text: string;
}

export const rejectionReasonTemplates: readonly ModerationReasonTemplate[] = [
  {
    id: "needs-detail",
    label: "Needs more detail",
    text: "Please add the date, the exact place and what happened, so the right office can act on it.",
  },
  {
    id: "needs-evidence",
    label: "Needs evidence",
    text: "Please attach a photo, document or link that supports what you describe.",
  },
  {
    id: "allegation-as-fact",
    label: "Allegation written as fact",
    text: "Please describe what you saw or were told, with the date and place, instead of stating a conclusion about a person or office that you cannot prove.",
  },
  {
    id: "personal-details",
    label: "Contains personal details",
    text: "Please remove private details such as phone numbers, home addresses and identity numbers. They cannot be published.",
  },
  {
    id: "duplicate",
    label: "Duplicate of an existing case",
    text: "This looks like a duplicate of a case that is already on Kranti. Please support that case instead of filing a new one.",
  },
  {
    id: "out-of-scope",
    label: "Outside what Kranti handles",
    text: "Kranti cannot take this kind of report, for example a court matter or an emergency. Please use the official route for it, such as the police or a court.",
  },
  {
    id: "policy-violation",
    label: "Breaks the content rules",
    text: "This submission breaks Kranti's content rules. Please read the moderation policy and submit a corrected version.",
  },
];

export const maxModerationReasonLength = 2000;

export function findRejectionReasonTemplate(id: string): ModerationReasonTemplate | undefined {
  return rejectionReasonTemplates.find((template) => template.id === id);
}
