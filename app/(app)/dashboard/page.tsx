"use client"

import { useEffect, useState } from "react"
import { useHousehold } from "@/lib/household-context"
import * as api from "@/lib/actions"
import { PageHeader } from "@/components/page-header"
import { QuickReading } from "@/components/quick-reading"
import { DashboardCards } from "@/components/dashboard-cards"
import { Setup } from "@/components/setup"
import type { Consumer, Reading } from "@/lib/types"
import { Skeleton } from "@/components/ui/skeleton"
import { useI18n } from "@/lib/i18n"
import { Button } from "@/components/ui/button"

type Snapshot = {id:string, meters:Consumer[], history:Record<string,Reading[]>}

export default function DashboardPage() {
  const { t,language } = useI18n()
  const { readingRevision, activeHousehold, memberships, loading, readingSaved } = useHousehold()
  const [data,setData] = useState<Snapshot|null>(null)
  const [failed,setFailed] = useState(false)
  const id = activeHousehold?.id
  const membership = memberships.find(m=>m.household_id===id)

  useEffect(()=>{
    if (!id) {setData(null);return}
    let cancelled=false
    setFailed(false)
    async function load(household:string) {
      const meters=await api.consumers(household,true)
      if (cancelled) return
      const rows=meters.length?await api.readings(meters.map(m=>m.id)):[]
      if (cancelled) return
      const history:Record<string,Reading[]>={}
      for (const row of rows) (history[row.consumer_id]??=[]).push(row)
      setData({id:household,meters,history})
    }
    load(id).catch(()=>{if (!cancelled) setFailed(true)})
    return ()=>{cancelled=true}
  },[id,readingRevision])

  if (failed && id) return <Button variant="outline" onClick={readingSaved}>{language==="de"?"Laden fehlgeschlagen · Erneut versuchen":"Load failed · Retry"}</Button>
  if (loading || (id && data?.id!==id) || (!id && memberships.length)) {
    return <div className="grid gap-5" aria-busy="true">
      <Skeleton className="h-10 w-48"/>
      <Skeleton className="h-32"/>
      <Skeleton className="h-64"/>
    </div>
  }
  if (!activeHousehold || !data || !membership) return <Setup meters={[]} onSuccess={readingSaved}/>
  return <div className="flex min-w-0 flex-col gap-5">
    <PageHeader title={t("Dashboard")} description={activeHousehold.name}
      actions={<QuickReading consumers={data.meters} onSuccess={readingSaved}/>}/>
    {Object.keys(data.history).length
      ? <DashboardCards key={membership.id} storageKey={"hometrack-dashboard-"+membership.id}
          meters={data.meters} history={data.history} onSuccess={readingSaved}/>
      : <Setup key={id} meters={data.meters} onSuccess={readingSaved}/>}
  </div>
}
