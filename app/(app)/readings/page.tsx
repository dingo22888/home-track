"use client"

import {useEffect, useState, useCallback, useMemo} from "react"
import Link from "next/link"
import { useHousehold } from "@/lib/household-context"
import * as api from "@/lib/actions"
import { QuickReading } from "@/components/quick-reading"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Card, CardContent } from "@/components/ui/card"
import { DataTable } from "@/components/data-table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import type { ColumnDef } from "@tanstack/react-table"
import { ClipboardList } from "lucide-react"
import type { Consumer, Reading } from "@/lib/types"
import { EmptyHouseholdState } from "@/components/empty-household-state"
import { useI18n } from "@/lib/i18n"

type ReadingWithConsumer = Reading & { consumer: Consumer }

export default function ReadingsPage() {
  const { t, formatDate, formatNumber } = useI18n()
  const { readingRevision, activeHousehold, loading: householdLoading } = useHousehold()
  const [consumers, setConsumers] = useState<Consumer[]>([])
  const [readings, setReadings] = useState<ReadingWithConsumer[]>([])
  const [selectedConsumerId, setSelectedConsumerId] = useState<string>("all")
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    if (!activeHousehold) {
      setConsumers([])
      setReadings([])
      setLoading(false)
      return
    }

    setLoading(true)

    const consumersData = await api.consumers(activeHousehold.id)

    setConsumers(consumersData || [])

    if (consumersData && consumersData.length > 0) {
      const consumerIds = consumersData.map((c) => c.id)
      const readingsData = await api.readings(consumerIds)
      setReadings((readingsData as ReadingWithConsumer[]) || [])
    } else {
      setReadings([])
    }

    setLoading(false)
  }, [activeHousehold])

  useEffect(() => {
    setSelectedConsumerId("all")
  }, [activeHousehold])

  useEffect(() => {
    fetchData()
  }, [fetchData, readingRevision])

  const filteredReadings = useMemo(() => {
    return selectedConsumerId === "all"
        ? readings
        : readings.filter((r) => r.consumer_id === selectedConsumerId)
  }, [selectedConsumerId, readings])

  const columns: ColumnDef<ReadingWithConsumer>[] = [
    {
      accessorKey: "reading_date",
      header: t("Date"),
      cell: ({ row }) => formatDate(row.original.reading_date),
    },
    {
      accessorKey: "consumer.name",
      header: t("Consumer"),
      cell: ({ row }) => (
        <Link
          href={`/consumers/${row.original.consumer_id}`}
          className="font-medium underline-offset-4 hover:underline"
        >
          {row.original.consumer.name}
        </Link>
      ),
    },
    {
      id: "type", accessorFn: row => t(row.consumer.type),
      header: t("Type"),
      cell: ({ row }) => (
        <Badge variant="secondary" className="capitalize">
          {t(row.original.consumer.type)}
        </Badge>
      ),
    },
    {
      accessorKey: "value",
      header: t("Value"),
      cell: ({ row }) => (
        <span className="font-mono">
          {formatNumber(row.original.value, 6)} {row.original.consumer.unit}
        </span>
      ),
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


  if (householdLoading || loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (!activeHousehold) {
    return <EmptyHouseholdState />
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Readings")}
        description={t("All readings for {name}", { name: activeHousehold.name })}
        actions={
          <>
          <Select value={selectedConsumerId} onValueChange={setSelectedConsumerId}>
            <SelectTrigger aria-label={t("Filter by consumer")} className="w-full sm:w-48">
              <SelectValue placeholder={t("Filter by consumer")} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">{t("All consumers")}</SelectItem>
              {consumers.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <QuickReading consumers={consumers.filter(c=>c.is_active)} onSuccess={fetchData} />
          </>
        }
      />

      {filteredReadings.length === 0 ? (
        <Card className="text-center">
          <CardContent className="flex flex-col items-center gap-4 py-12">
            <ClipboardList className="h-10 w-10 text-muted-foreground" />
            <div>
              <h3 className="font-semibold">{t("No readings yet")}</h3>
              <p className="text-sm text-muted-foreground">
                {t("Add readings from the consumer detail page.")}
              </p>
            </div>
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden py-0">
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <DataTable data={filteredReadings} columns={columns} label={t("Readings")} newest />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
