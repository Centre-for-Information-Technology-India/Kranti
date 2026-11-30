"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { ShieldAlert } from "lucide-react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const linkBase =
  "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-950 dark:focus-visible:outline-white";

export function IncidentReportsPaused() {
  const t = useTranslations("reportPaused");

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f4f1ea] px-6 py-12 text-slate-950 dark:bg-slate-950 dark:text-slate-50">
      <Card className="w-full max-w-lg border-slate-900/10 bg-white/90 shadow-lg dark:border-white/10 dark:bg-slate-900">
        <CardHeader className="space-y-4">
          <ShieldAlert aria-hidden="true" className="h-10 w-10 text-amber-600 dark:text-amber-400" />
          <CardTitle className="text-2xl">{t("title")}</CardTitle>
          <CardDescription className="text-base leading-7">{t("description")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3 sm:flex-row">
          <Link href="/issue/new" className={`${linkBase} bg-slate-950 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200`}>
            {t("raiseIssue")}
          </Link>
          <Link href="/guides" className={`${linkBase} border border-slate-900/20 hover:bg-slate-100 dark:border-white/20 dark:hover:bg-white/10`}>
            {t("readGuides")}
          </Link>
        </CardContent>
      </Card>
    </main>
  );
}
