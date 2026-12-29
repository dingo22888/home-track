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
  const { t, formatNumber } = useI18n()
  return (
    <div className="grid gap-3 sm:grid-cols-3 lg:gap-4">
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
            {formatNumber(consumerCount > 0
              ? Math.round((readingCount / consumerCount) * 100)
              : 0, 0)}
            %
          </div>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("Consumers with at least one reading")}
          </p>
        </CardContent>
      </Card>
    </div>
  )
}
