"use client"

import Link from "next/link"
import type { ColumnDef } from "@tanstack/react-table"
import { DataTable } from "@/components/data-table"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import type { Consumer, Reading } from "@/lib/types"
import { useI18n } from "@/lib/i18n"

type ReadingWithConsumer = Reading & { consumer: Consumer }

interface LatestReadingsTableProps {
  readings: ReadingWithConsumer[]
}

export function LatestReadingsTable({ readings }: LatestReadingsTableProps) {
  const { t, formatDate, formatNumber, language } = useI18n()
  const columns: ColumnDef<ReadingWithConsumer>[] = [
    {
      accessorKey: "consumer.name",
      header: t("Consumer"),
      cell: ({ row }) => (
        <Link href={`/consumers/${row.original.consumer_id}`} className="font-medium underline-offset-4 hover:underline">
          {row.original.consumer.name}
        </Link>
      ),
    },
    {
      id: "type", accessorFn: row => t(row.consumer.type),
      header: t("Type"),
      cell: ({ row }) => <Badge variant="secondary">{t(row.original.consumer.type)}</Badge>,
    },
    {
      accessorKey: "value",
      header: t("Value"),
      cell: ({ row }) => <span className="font-mono">{formatNumber(row.original.value, 6)} {row.original.consumer.unit}</span>,
    },
    {
      accessorKey: "reading_date",
      header: t("Date"),
      cell: ({ row }) => formatDate(row.original.reading_date),
    },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle>{language==="de"?"Letzte Ablesungen im Zeitraum":"Recent readings in period"}</CardTitle>
      </CardHeader>
      <CardContent>
        {readings.length === 0 ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {t("No readings yet. Add your first reading to get started.")}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <DataTable data={readings} columns={columns} label={language==="de"?"Letzte Ablesungen im Zeitraum":"Recent readings in period"} newest />
          </div>
        )}
      </CardContent>
    </Card>
  )
}
