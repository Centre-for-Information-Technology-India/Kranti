import type { Metadata } from "next";

import { IncidentReportsPaused } from "@/components/incident-reports-paused";
import { incidentReportsEnabled } from "@/lib/incident-reports";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function IncidentReportLayout({ children }: { children: React.ReactNode }) {
  return incidentReportsEnabled() ? <>{children}</> : <IncidentReportsPaused />;
}
