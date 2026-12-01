/**
 * Incident reports (hate, caste, gender and mob violence) are Kranti's most sensitive case type.
 * They stay paused until a restricted review queue exists, because submissions are saved but
 * nothing in the app can read or review them yet.
 *
 * Set NEXT_PUBLIC_KRANTI_INCIDENT_REPORTS_ENABLED=true at build time to turn them back on.
 * The value is read where it is used so the form, the create page and the API agree.
 */
export function incidentReportsEnabled(): boolean {
  return process.env.NEXT_PUBLIC_KRANTI_INCIDENT_REPORTS_ENABLED === "true";
}

export const incidentReportsPausedMessage =
  "Incident reports are paused while Kranti builds a restricted review process for them.";
