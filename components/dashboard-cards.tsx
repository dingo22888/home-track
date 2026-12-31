"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowDown, ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight, Droplets, Flame, Gauge, Plus, SlidersHorizontal, Zap } from "lucide-react"
import { toast } from "sonner"
import { baseline, calendar, compare, series, trend, validRange, type Period } from "@/lib/dashboard"
import { todayBerlin } from "@/lib/reading-check"
import { useI18n } from "@/lib/i18n"
import type { Consumer, Reading } from "@/lib/types"
import { Button } from "./ui/button"
import { ReadingFormDialog } from "./reading-form-dialog"
import { ConsumptionChart } from "./consumption-chart"
import { LatestReadingsTable } from "./latest-readings-table"

function Sparkline({values,label}:{values:(number|null)[],label:string}) {
  const max=Math.max(0,...values.map(x=>x??0))||1
  const x=(i:number)=>values.length===1?70:4+132*i/Math.max(values.length-1,1)
  const y=(value:number)=>43-37*value/max
  return <svg viewBox="0 0 140 48" className="h-12 w-28 shrink-0 text-primary" role="img" aria-label={label}>
    <title>{label}</title>
    <path d="M4 44H136" stroke="currentColor" opacity=".22" strokeDasharray="3 3"/>
    <path d={values.map((v,i)=>v===null?"":(values[i-1]==null?"M":"L")+x(i)+" "+y(v)).join(" ")}
      fill="none" stroke="currentColor" strokeLinejoin="round" strokeLinecap="round" strokeWidth="2.5"/>
    {values.map((v,i)=>v!==null && (values[i-1]==null || values[i+1]==null) &&
      <circle key={i} cx={x(i)} cy={y(v)} r="3" fill="currentColor"/>)}
  </svg>
}

type Preferences = {order:string[],hidden:string[]}
function preferences(key:string):Preferences {
  try {
    const saved=JSON.parse(localStorage.getItem(key)||"null")
    if (Array.isArray(saved?.order) && Array.isArray(saved.hidden)) return saved
  } catch {}
  return {order:[],hidden:[]}
}

export function DashboardCards({meters,history,storageKey,onSuccess}:{
  meters:Consumer[],history:Record<string,Reading[]>,storageKey:string,onSuccess:()=>void
}) {
  const {language,formatDate:date,formatNumber:num,t}=useI18n()
  const de=language==="de"
  const today=todayBerlin()
  const [period,setPeriod]=useState<Period>("month")
  const [offset,setOffset]=useState(0)
  const [custom,setCustom]=useState(()=>calendar(today,"month",0))
  const [year,setYear]=useState(false)
  const [editing,setEditing]=useState(false)
  const [selected,setSelected]=useState<Consumer|null>(null)
  const [prefs,setPrefs]=useState(()=>preferences(storageKey))
  const [charts,setCharts]=useState(false)
  const range=period==="custom"?custom:calendar(today,period,offset)
  const valid=validRange(range,today)
  const reference=valid?baseline(range,period,year):range
  const periods = de ? {month:"Monat",quarter:"Quartal",year:"Jahr",custom:"Frei"}
    : {month:"Month",quarter:"Quarter",year:"Year",custom:"Custom"}
  const sorted=[...meters].sort((a,b)=>{
    const rank=(id:string)=>prefs.order.includes(id)?prefs.order.indexOf(id):Infinity
    return rank(a.id)-rank(b.id)
  })
  const visible=sorted.filter(m=>!prefs.hidden.includes(m.id))
  function save(next:Preferences) {
    setPrefs(next)
    try {localStorage.setItem(storageKey,JSON.stringify(next))}
    catch {toast.error(de?"Einstellung gilt nur bis zum Neuladen.":"Preferences apply until reload only.")}
  }
  function move(i:number,by:number) {
    const order=sorted.map(m=>m.id)
    order.splice(i+by,0,...order.splice(i,1))
    save({...prefs,order})
  }
  const intervals=useMemo(()=>Object.fromEntries(meters.map(m=>[m.id,
    series((history[m.id]||[]).map(r=>({day:r.reading_date,value:r.value})))
  ])),[meters,history])
  const entries=visible.map(m=>{
    const rows=history[m.id]||[]
    return {m,latest:rows[0],open:!rows.some(r=>r.reading_date>=range.from && r.reading_date<=range.to)}
  })
  const missing=entries.filter(e=>e.open)
  const recent=visible.flatMap(m=>(history[m.id]||[]).filter(r=>r.reading_date>=range.from && r.reading_date<=range.to)
    .map(r=>({...r,consumer:m}))).sort((a,b)=>b.reading_date.localeCompare(a.reading_date)).slice(0,8)
  const arrow="size-11 shrink-0"
  return <>
    <section className="grid min-w-0 grid-cols-1 gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid w-full grid-cols-4 rounded-xl bg-muted p-1 sm:w-auto">
          {(Object.keys(periods) as Period[]).map(key=><button key={key} aria-pressed={key===period}
            onClick={()=>{setOffset(0);setPeriod(key)}}
            className="min-h-11 rounded-lg text-sm font-medium text-muted-foreground aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm sm:px-4">
            {periods[key]}</button>)}
        </div>
        <div className="flex w-full items-center justify-between gap-2 sm:w-auto">
          <select aria-label={de?"Vergleich":"Compare"} value={year?"year":"prev"} onChange={e=>setYear(e.target.value==="year")}
            className="h-11 min-w-0 rounded-lg border bg-card px-2 text-sm">
            <option value="prev">{de?"Vorzeitraum":"Previous period"}</option>
            <option value="year">{de?"Vorjahreszeitraum":"Year ago"}</option>
          </select>
          <Button variant="outline" className="h-11" aria-expanded={editing} onClick={()=>setEditing(!editing)}>
            <SlidersHorizontal/>{de?"Karten":"Cards"}
          </Button>
        </div>
      </div>
      {editing && <div className="grid grid-cols-1 divide-y rounded-xl border bg-card px-4">
        {sorted.map((m,i)=><div key={m.id} className="flex items-center py-1">
          <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-sm [overflow-wrap:anywhere]">
            <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={!prefs.hidden.includes(m.id)}
              onChange={e=>save({...prefs,hidden:e.target.checked?prefs.hidden.filter(id=>id!==m.id):[...prefs.hidden,m.id]})}/>
            {m.name}</label>
          {[-1,1].map(by=><Button key={by} variant="ghost" size="icon" className={arrow} onClick={()=>move(i,by)}
            aria-label={m.name+(by<0?(de?" nach oben":" up"):(de?" nach unten":" down"))} disabled={!sorted[i+by]}>
            {by<0?<ArrowUp/>:<ArrowDown/>}</Button>)}
        </div>)}
        <div className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs text-muted-foreground">
          {de?"Gilt auf diesem Gerät für diesen Haushalt.":"Saved for this household on this device."}
          <Button variant="ghost" onClick={()=>save({order:[],hidden:[]})}>{de?"Zurücksetzen":"Reset"}</Button>
        </div>
      </div>}
      {period==="custom"?<div className="grid grid-cols-2 gap-3">
        {(["from","to"] as const).map(field=><label key={field} className="grid min-w-0 grid-cols-1 gap-1 text-sm">
          {field==="from"?(de?"Von":"From"):(de?"Bis":"To")}
          <input type="date" min="1900-01-01" max={today} value={custom[field]} className="h-11 min-w-0 max-w-full rounded-lg border bg-card px-2 text-base"
            onChange={e=>setCustom({...custom,[field]:e.target.value})}/></label>)}
      </div>:<div className="flex items-center justify-between rounded-xl border bg-card px-1">
        <Button className={arrow} variant="ghost" size="icon" disabled={range.from<="1900-01-01"} aria-label={de?"Zurück":"Back"} onClick={()=>setOffset(offset-1)}><ChevronLeft/></Button>
        <strong className="text-center text-sm">{date(range.from)} – {date(range.to)}</strong>
        <Button className={arrow} variant="ghost" size="icon" disabled={!offset} aria-label={de?"Weiter":"Next"} onClick={()=>setOffset(offset+1)}><ChevronRight/></Button>
      </div>}
      {valid?<div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{de?"Vergleich mit ":"Compared with "}{date(reference.from)} – {date(reference.to)}</span>
        {offset!==0 && period!=="custom" && <button className="text-primary" onClick={()=>setOffset(0)}>{de?"Zum aktuellen Zeitraum":"Current period"}</button>}
      </div>:<p role="alert">{de?"Bitte wähle einen gültigen Zeitraum bis heute.":"Select a valid range ending no later than today."}</p>}
    </section>
    {!visible.length && <Button variant="outline" onClick={()=>setEditing(true)}>{de?"Keine Karten sichtbar · Auswahl ändern":"No cards visible · Change selection"}</Button>}
    {valid && !!visible.length && <>
      <section className="flex flex-wrap items-center gap-2 rounded-xl bg-primary/10 px-4 py-3 text-sm">
        <strong className="mr-auto">{de? "Im Zeitraum abgelesen":"Read in period"} · {visible.length-missing.length}/{visible.length}</strong>
        {!!missing.length && <span>{de?"Offen":"Missing"}</span>}
        {missing.map(({m})=><button key={m.id} onClick={()=>setSelected(m)} className="flex min-h-10 items-center gap-1 rounded-lg bg-card px-3 text-primary [overflow-wrap:anywhere]">
          <Plus size={15}/>{m.name}</button>)}
      </section>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {entries.map(({m,latest})=>{
          const {now,before,change,high}=compare(intervals[m.id],range,reference,today)
          const Icon={gas:Flame,electricity:Zap,water:Droplets,custom:Gauge}[m.type]||Gauge
          const amount=(value:number|null)=>value===null?"–":num(value,3)+" "+m.unit
          return <article key={m.id} className="flex min-w-0 flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <Link className="flex min-w-0 items-center gap-2 font-semibold hover:underline [overflow-wrap:anywhere]" href={"/consumers/"+m.id}>
                <span className="rounded-xl bg-primary/10 p-2 text-primary"><Icon size={20}/></span>{m.name}<ArrowUpRight className="size-4 shrink-0 text-muted-foreground"/>
              </Link>
              <Button variant="outline" className={arrow} size="icon" aria-label={t("Add reading")+" · "+m.name} onClick={()=>setSelected(m)}><Plus/></Button>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div><p className="text-xs text-muted-foreground">{now.days > 0 && now.days < now.length-(range.to===today?1:0) ? (de?"Teilverbrauch":"Partial usage") : (de?"Verbrauch":"Usage")} · {now.days}/{now.length} {de?"Tage":"days"}</p>
                <p className="text-2xl font-semibold tracking-tight tabular-nums [overflow-wrap:anywhere]">{now.estimated?"≈ ":""}{amount(now.total)}</p>
              </div>
              {!!now.days && <Sparkline values={trend(intervals[m.id],range)} label={de?"Tagesverbrauch im Zeitraum":"Daily usage over the period"}/>}
            </div>
            <div className="text-sm">
              {now.days?<div className="flex flex-wrap items-center justify-between gap-2">
                <strong>Ø {amount(now.average)}/{de?"Tag":"day"}</strong>
                {change!==null && <span className="rounded-lg bg-primary/10 px-2 py-1 font-medium text-primary">
                  {before.estimated||now.estimated?"≈ ":""}{change>=0.05?"+":""}{num(Math.abs(change)<0.05?0:change,1)} %</span>}
              </div>:<p>{de?"Keine auswertbaren Tage im Zeitraum.":"No covered days in this period."}</p>}
              <p className="mt-1 text-xs text-muted-foreground">{de?"Vergleich":"Reference"} · {before.estimated?"≈ ":""}{amount(before.total)} · {before.days}/{before.length} {de?"Tage":"days"}{before.average!==null && " · Ø "+amount(before.average)+"/"+(de?"Tag":"day")}</p>
            </div>
            {(now.invalid||high) && <p className="rounded-lg bg-amber-500/10 p-2 text-sm text-amber-900 dark:text-amber-200">
              {now.invalid?(de?"Zählerstand gesunken oder widersprüchlich. Betroffene Tage ausgelassen.":"Lower or conflicting reading. Affected days excluded."):
                (de?"Letzter Tagesdurchschnitt mehr als dreimal so hoch wie zuvor.":"Latest daily average more than tripled.")}</p>}
            <div className="mt-auto flex flex-wrap items-center justify-between gap-1 border-t pt-3 text-sm">
              <span className="text-muted-foreground">{latest?(de?"Zuletzt · ":"Latest · ")+date(latest.reading_date):t("No readings yet. Add your first reading to get started.")}</span>
              {latest && <strong className="tabular-nums [overflow-wrap:anywhere]">{num(latest.value,6)} {m.unit}</strong>}
            </div>
          </article>
        })}
      </div>
      <details className="text-sm text-muted-foreground">
        <summary className="cursor-pointer py-2">{de?"Wie werden die Werte berechnet?":"How are values calculated?"}</summary>
        <p>{de?"Der Verbrauch verteilt sich gleichmäßig auf die Tage zwischen zwei Ablesungen. Der Ablesetag zählt zum nächsten Intervall. ≈ kennzeichnet anteilige Werte. Wir rechnen nicht über die letzte Ablesung hinaus. Prozentwerte vergleichen Tagesdurchschnitte bei vollständiger Abdeckung der vergangenen Tage. Offen bedeutet, dass im Zeitraum keine Ablesung vorliegt. Der letzte Stand bleibt unabhängig vom Filter sichtbar.":"Usage is spread evenly between readings. Each reading day starts a new interval. ≈ indicates apportioned values. No extrapolation beyond the latest reading. Percentages compare daily averages for fully covered elapsed days. Missing means no reading in this period. Latest values ignore the filter."}</p>
      </details>
      {!!recent.length && <LatestReadingsTable readings={recent}/>}
      <details onToggle={e=>setCharts(e.currentTarget.open)}>
        <summary className="cursor-pointer py-3 font-medium">{de?"Verbrauchsdiagramme · Gesamter Verlauf":"Consumption charts · Full history"}</summary>
        {charts && <div className="grid grid-cols-1 gap-4 md:grid-cols-2">{visible.map(m=>
          <ConsumptionChart key={m.id} title={m.name} href={"/consumers/"+m.id} unit={m.unit} compact readings={history[m.id]||[]}/>)}</div>}
      </details>
    </>}
    {selected && <ReadingFormDialog open initialDay={range.to===today ? today : range.from===range.to ? range.from : ""} onOpenChange={v=>{if(!v)setSelected(null)}} consumerId={selected.id} consumerName={selected.name} unit={selected.unit} onSuccess={onSuccess}/>}
  </>
}
