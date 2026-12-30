"use client"

import { useEffect, useState } from "react"
import { useHousehold } from "@/lib/household-context"
import * as api from "@/lib/actions"
import { PageHeader } from "@/components/page-header"
import { QuickReading } from "@/components/quick-reading"
import { DashboardCards } from "@/components/dashboard-cards"
import { LatestReadingsTable } from "@/components/latest-readings-table"
import { ConsumptionChart, getConsumptionPoints } from "@/components/consumption-chart"
import { Setup } from "@/components/setup"
import type { Consumer, Reading } from "@/lib/types"
import { Skeleton } from "@/components/ui/skeleton"
import { useI18n } from "@/lib/i18n"

export default function DashboardPage() {
  const { t } = useI18n()
  const { readingRevision, activeHousehold, loading: householdLoading } = useHousehold()
  const [consumers, setConsumers] = useState<Consumer[]>([])
  const [latestReadings, setLatestReadings] = useState<
    (Reading & { consumer: Consumer })[]
  >([])
  const [readingsByConsumer, setReadingsByConsumer] = useState<Record<string, Reading[]>>({})
  const [revision, setRevision] = useState(0)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!activeHousehold) {
      setConsumers([])
      setLatestReadings([])
      setLoading(false)
      return
    }

    let cancelled = false
    async function fetchData() {
      setLoading(true)

      // Fetch consumers for active household
      const consumersData = await api.consumers(activeHousehold!.id, true)

      if (cancelled) return
      setConsumers(consumersData || [])
      const readingsById: Record<string, Reading[]> = {}

      if (consumersData && consumersData.length > 0) {
        const consumerIds = consumersData.map((c) => c.id)
        const readingsData = await api.readings(consumerIds)

        if (cancelled) return
        for (const reading of readingsData || []) {
          const list = readingsById[reading.consumer_id] || []
          list.push(reading as Reading)
          readingsById[reading.consumer_id] = list
        }
        setReadingsByConsumer(readingsById)

        // Get latest reading per consumer (client-side dedup)
        const latestMap = new Map<string, Reading & { consumer: Consumer }>()
        for (const r of readingsData || []) {
          if (!latestMap.has(r.consumer_id)) {
            latestMap.set(r.consumer_id, r as Reading & { consumer: Consumer })
          }
        }
        setLatestReadings(Array.from(latestMap.values()))
      } else {
        setLatestReadings([])
        setReadingsByConsumer({})
      }

      setLoading(false)
    }

    fetchData()
    return () => { cancelled = true }
  }, [activeHousehold, revision, readingRevision])

  if (householdLoading || loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-8 w-48" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
        <Skeleton className="h-64" />
      </div>
    )
  }

  if (!activeHousehold) {
    return <Setup meters={[]} onSuccess={() => setRevision(n => n+1)} />
  }

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={t("Dashboard")}
        description={activeHousehold.name}
        actions={<QuickReading consumers={consumers} onSuccess={() => setRevision(n => n+1)} />}
      />
      {!latestReadings.length && <Setup key={activeHousehold.id} meters={consumers} onSuccess={()=>setRevision(n=>n+1)} />}
      {latestReadings.length > 0 && <>
      <DashboardCards
        consumerCount={consumers.length}
        readingCount={latestReadings.length}
      />
      {consumers.length > 0 && (
        <section className="flex flex-col gap-4" aria-labelledby="consumption-overview">
          <div>
            <h2 id="consumption-overview" className="text-lg font-semibold">{t("Consumption overview")}</h2>
            <p className="text-sm text-muted-foreground">{t("Recent usage for each consumer.")}</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4">
            {consumers.map((consumer) => (
              <ConsumptionChart
                key={consumer.id}
                title={consumer.name}
                href={`/consumers/${consumer.id}`}
                unit={consumer.unit}
                compact
                data={getConsumptionPoints(readingsByConsumer[consumer.id] || [], "month")}
              />
            ))}
          </div>
        </section>
      )}
      <LatestReadingsTable readings={latestReadings} />
      </>}
    </div>
  )
}
