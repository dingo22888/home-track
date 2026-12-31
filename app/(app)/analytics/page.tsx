"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { consumers, readings } from "@/lib/actions"
import { useHousehold } from "@/lib/household-context"
import { useI18n } from "@/lib/i18n"
import type { Consumer, Reading } from "@/lib/types"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/page-header"
import { EmptyHouseholdState } from "@/components/empty-household-state"
import { ConsumptionChart } from "@/components/consumption-chart"

export default function AnalyticsPage() {
  const {activeHousehold,loading}=useHousehold()
  const {language}=useI18n()
  if(loading) return <Skeleton className="h-72"/>
  if(!activeHousehold) return <EmptyHouseholdState/>
  return <div className="grid min-w-0 grid-cols-1 gap-5">
    <PageHeader title={language==="de"?"Auswertungen":"Analytics"} description={activeHousehold.name}/>
    <HouseholdCharts key={activeHousehold.id} id={activeHousehold.id}/>
  </div>
}

function HouseholdCharts({id}:{id:string}) {
  const {language,t}=useI18n()
  const {readingRevision}=useHousehold()
  const [meters,setMeters]=useState<Consumer[]>()
  const [choice,setChoice]=useState("")
  const [snapshot,setSnapshot]=useState<{key:string,rows:Reading[]}>()
  const [retry,setRetry]=useState(0)
  const [error,setError]=useState(false)
  const meter=meters?.find(m=>m.id===choice)??meters?.[0]
  const key=meter?.id
  useEffect(()=>{
    let stale=false
    consumers(id,true).then(rows=>{if(!stale)setMeters(rows)}).catch(()=>{if(!stale)setError(true)})
    return ()=>{stale=true}
  },[id,retry])
  useEffect(()=>{
    if(!key)return
    let stale=false
    readings([key]).then(rows=>{if(!stale)setSnapshot({key,rows})}).catch(()=>{if(!stale)setError(true)})
    return ()=>{stale=true}
  },[key,retry,readingRevision])
  if(error)return <Button variant="outline" onClick={()=>{setError(false);setRetry(n=>n+1)}}>{language==="de"?"Laden fehlgeschlagen · Erneut versuchen":"Load failed · Retry"}</Button>
  if(!meters)return <Skeleton className="h-80"/>
  if(!meter)return <Button asChild><Link href="/consumers">{t("Add consumer")}</Link></Button>
  return <>
    <label className="grid min-w-0 grid-cols-1 gap-2 text-sm font-medium sm:max-w-sm">{language==="de"?"Zähler":"Meter"}
      <select value={key} className="h-12 w-full min-w-0 rounded-lg border bg-card px-3 text-base" onChange={e=>setChoice(e.target.value)}>
        {meters.map(m=><option key={m.id} value={m.id}>{m.name} · {m.unit}</option>)}
      </select>
    </label>
    {snapshot?.key===meter.id?<ConsumptionChart key={meter.id} readings={snapshot.rows} unit={meter.unit} title={meter.name} href={"/consumers/"+meter.id}/>:<Skeleton className="h-80"/>}
  </>
}
