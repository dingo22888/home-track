"use client"

import { Gauge, ClipboardList, Activity } from "lucide-react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { useI18n } from "@/lib/i18n"

interface DashboardCardsProps {
  consumerCount: number
  readingCount: number
}

export function DashboardCards({
  consumerCount,
  readingCount,
}: DashboardCardsProps) {
  const { t, formatNumber, language } = useI18n()
  const coverage = consumerCount ? Math.round(readingCount / consumerCount * 100) : 0
  return <>
    <dl className="grid grid-cols-3 divide-x rounded-xl border bg-card py-3 text-center sm:hidden">
      {[[language === "de" ? "Zähler" : "Meters", consumerCount],
        [language === "de" ? "Abgelesen" : "With data", readingCount],
        [t("Coverage"), coverage + "%"]].map(([label, count]) =>
        <div key={label} className="flex flex-col-reverse gap-1">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="text-xl font-semibold tabular-nums">{count}</dd>
        </div>)}
    </dl>
    <div className="hidden gap-3 sm:grid sm:grid-cols-3 lg:gap-4">
      <Card className="gap-1 py-4 sm:gap-3 sm:py-5">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium">
            {t("Active Consumers")}
          </CardTitle>
          <Gauge className="size-5 shrink-0 text-primary" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-semibold tabular-nums sm:text-3xl">{formatNumber(consumerCount, 0)}</div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Tracked in this household")}
          </p>
        </CardContent>
      </Card>
      <Card className="gap-1 py-4 sm:gap-3 sm:py-5">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium">
            {t("Consumers with readings")}
          </CardTitle>
          <ClipboardList className="size-5 shrink-0 text-primary" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-semibold tabular-nums sm:text-3xl">{formatNumber(readingCount, 0)}</div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("At least one meter reading")}
          </p>
        </CardContent>
      </Card>
      <Card className="gap-1 py-4 sm:gap-3 sm:py-5">
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium">{t("Coverage")}</CardTitle>
          <Activity className="size-5 shrink-0 text-primary" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-semibold tabular-nums sm:text-3xl">
            {coverage}%
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Consumers with at least one reading")}
          </p>
        </CardContent>
      </Card>
    </div>
  </>
}
