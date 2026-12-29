"use client"

import { useEffect, useState, useCallback } from "react"
import { useParams } from "next/navigation"
import Link from "next/link"
import * as api from "@/lib/actions"
import { PageHeader } from "@/components/page-header"
import { ReadingFormDialog } from "@/components/reading-form-dialog"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DataTable } from "@/components/data-table"
import type { ColumnDef } from "@tanstack/react-table"
import { Plus, ArrowLeft } from "lucide-react"
import type { Consumer, Reading } from "@/lib/types"
import { ConsumptionChart } from "@/components/consumption-chart"
import { useHousehold } from "@/lib/household-context"
import { useI18n } from "@/lib/i18n"

export default function ConsumerDetailPage() {
  const { t, formatDate, formatNumber } = useI18n()
  const { readingRevision } = useHousehold()
  const params = useParams()
  const consumerId = params.id as string
  const [consumer, setConsumer] = useState<Consumer | null>(null)
  const [readings, setReadings] = useState<Reading[]>([])
  const [loading, setLoading] = useState(true)
  const [dialogOpen, setDialogOpen] = useState(false)

  const fetchData = useCallback(async () => {
    setLoading(true)

    const consumerData = await api.consumer(consumerId)

    setConsumer(consumerData)

    const readingsData = await api.readings([consumerId])

    setReadings(readingsData || [])
    setLoading(false)
  }, [consumerId])

  useEffect(() => {
    fetchData()
  }, [fetchData, readingRevision])

  const columns: ColumnDef<Reading>[] = [
    {
      accessorKey: "reading_date",
      header: t("Date"),
      cell: ({ row }) => formatDate(row.original.reading_date),
    },
    {
      accessorKey: "value",
      header: t("Value"),
      cell: ({ row }) => (
        <span className="font-mono">
          {formatNumber(row.original.value, 6)} {consumer?.unit}
        </span>
      ),
    },
    {
      id: "consumption",
      accessorFn: (r, i) => readings[i+1] ? r.value - readings[i+1].value : undefined,
      header: t("Consumption"),
      cell: ({ row }) => {
        const idx = row.index
        if (idx < readings.length - 1) {
          const prev = readings[idx + 1]
          const delta = row.original.value - prev.value
          return (
            <span className={`font-mono ${delta < 0 ? "text-destructive" : ""}`}>
              {delta >= 0 ? "+" : ""}
              {formatNumber(delta, 6)} {consumer?.unit}
            </span>
          )
        }
        return <span className="text-muted-foreground">-</span>
      },
    },
    {
      accessorKey: "notes",
      header: t("Notes"),
      cell: ({ row }) => (
        <span className="block min-w-32 max-w-80 whitespace-normal break-words text-muted-foreground">
          {row.original.notes || "-"}
        </span>
      ),
    },
  ]


  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (!consumer) {
    return (
      <div className="flex flex-col gap-6">
        <PageHeader title={t("Consumer not found")} />
        <Button asChild variant="outline">
          <Link href="/consumers">
            <ArrowLeft className="mr-2 h-4 w-4" />
            {t("Back to consumers")}
          </Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-start gap-2 sm:items-center">
        <Button asChild variant="ghost" size="icon">
          <Link href="/consumers">
            <ArrowLeft className="h-4 w-4" />
            <span className="sr-only">{t("Back")}</span>
          </Link>
        </Button>
        <PageHeader
          title={consumer.name}
          description={`${t(consumer.type)} - ${consumer.unit}`}
          actions={
            <Button onClick={() => setDialogOpen(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t("Add reading")}
            </Button>
          }
        />
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 [&>div]:gap-1 [&>div]:py-4 [&>div:last-child]:col-span-2 lg:[&>div:last-child]:col-span-1">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">{t("Type")}</CardTitle>
          </CardHeader>
          <CardContent>
            <Badge variant="secondary" className="capitalize">
              {t(consumer.type)}
            </Badge>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">{t("Unit")}</CardTitle>
          </CardHeader>
          <CardContent>
            <span className="font-mono text-lg">{consumer.unit}</span>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium">{t("Location")}</CardTitle>
          </CardHeader>
          <CardContent>
            <span>{consumer.location || t("Not specified")}</span>
          </CardContent>
        </Card>
      </div>

      <ConsumptionChart
      title="Consumption over time"
      unit={consumer.unit}
      readings={readings}
      />

      <Card>
        <CardHeader>
          <CardTitle>{t("Reading History")}</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          {readings.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-muted-foreground">
              {t("No readings yet. Add your first reading.")}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <DataTable data={readings} columns={columns} label={t("Readings")} newest />
            </div>
          )}
        </CardContent>
      </Card>

      <ReadingFormDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        consumerId={consumer.id}
        consumerName={consumer.name}
        unit={consumer.unit}
        onSuccess={fetchData}
      />
    </div>
  )
}
