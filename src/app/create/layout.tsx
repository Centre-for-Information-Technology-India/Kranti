import type { Metadata } from "next";

import { incidentReportsEnabled } from "@/lib/incident-reports";

const reports = incidentReportsEnabled();

export const metadata: Metadata = {
  title: reports ? "Create — Issue, Petition, Campaign, or Report" : "Create — Issue, Petition, or Campaign",
  description: reports
    ? "Choose what to create on Kranti — raise a civic issue, file a petition, launch a campaign, or document an incident with evidence."
    : "Choose what to create on Kranti — raise a civic issue, file a petition, or launch a campaign.",
  alternates: { canonical: "/create" },
};

export default function CreateLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
