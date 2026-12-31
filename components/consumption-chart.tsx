"use client"

import Link from "next/link"
import { useMemo, useState } from "react"
import { ArrowUpRight, ChevronLeft, ChevronRight, ChartColumn, ChartLine } from "lucide-react"
import { Bar, ComposedChart, CartesianGrid, Cell, Line, XAxis, YAxis } from "recharts"
import { Card } from "./ui/card"
import { Button } from "./ui/button"
import { ChartContainer, ChartTooltip } from "./ui/chart"
import { useI18n } from "@/lib/i18n"
import { shift, usage } from "@/lib/dashboard"
import { todayBerlin } from "@/lib/reading-check"
import { history, pageRange, points, complete, extremes, weekOf, type Interval, type ReadingLike, type Sample } from "@/lib/analytics"
import { DataTable } from "./data-table"
import type { ColumnDef } from "@tanstack/react-table"
import { AnalyticsSummary } from "./analytics-summary"

const config={current:{color:"var(--chart-1)"},prior:{color:"var(--chart-2)"}}
type Props={readings:ReadingLike[],unit:string,href?:string,title?:string,compact?:boolean,defaultInterval?:Interval}

export function ConsumptionChart({readings,unit,href,title,compact=false,defaultInterval="month"}:Props) {
  const { t, language, locale, formatNumber:num, formatDate:date }=useI18n()
  const de=language==="de"
  const [interval,setInterval]=useState<Interval>(defaultInterval)
  const [line,setLine]=useState(false)
  const [compare,setCompare]=useState(!compact)
  const [expanded,setExpanded]=useState(false)
  const [width,setWidth]=useState(320)
  const [offset,setOffset]=useState(0)
  const [selection,setSelection]=useState<number|null>(null)
  const data=useMemo(()=>history(readings),[readings])
  const today=todayBerlin()
  const anchor=shift(data.at(-1)?.end??today,-1)
  const window=pageRange(interval,anchor,offset)
  const rows=useMemo(()=>points(data,interval,window),[data,interval,window.from,window.to])
  const summary=usage(data,window)
  const stats=extremes(rows)
  const labels={day:t("Day"),week:t("Week"),month:t("Month"),quarter:de?"Quartal":"Quarter",year:t("Year")}
  const showPrior=compare && interval!=="year"
  const shortMonth=new Intl.DateTimeFormat(locale,{month:"short",timeZone:"UTC"})
  const axis=new Intl.NumberFormat(locale,{notation:"compact",maximumSignificantDigits:3})
  function label(day:string) {
    if(interval==="week") return (de?"KW ":"W ")+weekOf(day).week
    if(interval==="month") return shortMonth.format(new Date(day))
    if(interval==="year") return day.slice(0,4)
    if(interval==="quarter") return "Q"+Math.ceil(Number(day.slice(5,7))/3)
    return de?day.slice(8)+"."+day.slice(5,7)+".":day.slice(5,7)+"/"+day.slice(8)
  }
  const format=(s:Sample|null)=>s?.total==null?"–":(s.estimated?"≈ ":"")+num(s.total,3)+" "+unit
  const quality=(s:Sample)=>s.invalid?(de?"Messlücke prüfen":"Check gap"):s.total===null?(de?"Keine Daten":"No data"):
    s.days+"/"+s.length+(de?" Tage":" days")+(s.estimated?(de?" · anteilig":" · allocated"):"")
  const chart=rows.map(({sample,reference,range})=>({
    label:label(range.from),current:sample.total,prior:reference?.total??null
  }))
  const capacity=Math.max(2,Math.floor((width-60)/(interval==="week"||interval==="day"?62:46)))
  const count=Math.min(chart.length,capacity)
  const ticks=Array.from({length:count},(_,i)=>chart[Math.round(i*(chart.length-1)/(count-1))].label)
  const last=rows.findLastIndex(r=>r.sample.total!==null)
  const index=Math.min(selection??Math.max(last,0),rows.length-1)
  const active=rows[index]
  const hasPrior=showPrior && rows.some(r=>r.reference?.total!=null)
  const step=(by:number)=>{setOffset(offset+by);setSelection(null)}
  const heading=title||t("Consumption over time")
  const year=Number(window.from.slice(0,4))
  const headingRange=interval==="month"||interval==="quarter"?String(year):
    interval==="year"?year+" – "+window.to.slice(0,4):date(window.from)+" – "+date(window.to)
  const amount=active.sample
  const prior=active.reference
  const delta=prior && complete(prior) && complete(amount) && prior.total!>0
    ? (amount.total!/prior.total!-1)*100:null
  const tableRows=useMemo(()=>rows.map(r=>({...r,id:r.range.from})),[rows])
  const columns:ColumnDef<typeof tableRows[number]>[]=[
    {id:"name",header:labels[interval],accessorFn:r=>r.id,cell:({row})=>label(row.original.id)},
    {id:"consumption",header:t("Consumption"),accessorFn:r=>r.sample.total??undefined,
      cell:({row})=><strong>{format(row.original.sample)}</strong>},
    {id:"days",header:de?"Abdeckung":"Coverage",accessorFn:r=>r.sample.days/r.sample.length,
      cell:({row})=>quality(row.original.sample)},
  ]
  if(showPrior) columns.push({
    id:"prior",header:de?"Vorjahr":"Prior year",accessorFn:r=>r.reference?.total??undefined,
    cell:({row})=><span className="text-muted-foreground"><span className="lg:hidden">{de?"Vorjahr":"Prior year"} · </span>
      {format(row.original.reference)}{row.original.reference?.days ? " · "+quality(row.original.reference):""}</span>
  })
  const toggle="inline-flex min-h-11 items-center justify-center rounded-lg px-1 text-xs font-medium text-muted-foreground aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm sm:px-3 sm:text-sm"
  const selectPoint=(state:{activeTooltipIndex?:number})=>{
    const i=state?.activeTooltipIndex
    if(i!=null && rows[i]) setSelection(i)
  }
  return <div className="grid min-w-0 grid-cols-1 gap-4">
    <Card className="min-w-0 gap-4 px-3 py-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="min-w-0 font-semibold [overflow-wrap:anywhere]">
          {href?<Link href={href} className="hover:text-primary">{heading} <ArrowUpRight className="inline size-4 text-primary"/></Link>:heading}
        </h2>
        <div className="flex rounded-xl bg-muted p-1">
          {[false,true].map((v,i)=>{
            const Icon=v?ChartLine:ChartColumn
            const name=v?(de?"Linien":"Lines"):(de?"Balken":"Bars")
            return <button key={i} title={name} aria-label={name} aria-pressed={line===v} onClick={()=>setLine(v)} className={toggle+" min-w-11"}><Icon size={18}/></button>
          })}
        </div>
      </div>
      {data.length===0?<p className="py-8 text-center text-sm text-muted-foreground">{t("Not enough readings for a chart yet.")}</p>:<>
        <div className="grid grid-cols-5 rounded-xl bg-muted p-1 [&>button]:px-0" role="group" aria-label={t("Consumption interval")}>
          {(Object.keys(labels) as Interval[]).map(k=><button key={k} className={toggle} aria-pressed={interval===k}
            onClick={()=>{setInterval(k);setOffset(0);setSelection(null)}}>{labels[k]}</button>)}
        </div>
        <div className="flex items-center justify-between gap-1">
          <Button size="icon" className="size-11" variant="outline" aria-label={de?"Früher":"Earlier"}
            disabled={window.from<=data[0].start} onClick={()=>step(-1)}><ChevronLeft/></Button>
          <div className="text-center text-sm font-medium">{headingRange}
            {offset!==0 && <button className="block min-h-8 w-full text-xs text-primary" onClick={()=>step(-offset)}>{de?"Zum letzten Stand":"Latest"}</button>}
          </div>
          <Button size="icon" className="size-11" variant="outline" aria-label={de?"Später":"Later"}
            disabled={offset===0} onClick={()=>step(1)}><ChevronRight/></Button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <div><strong className="text-xl tabular-nums">{format(summary)}</strong>
            <p className="text-xs text-muted-foreground">{quality(summary)}{summary.average!==null && " · Ø "+num(summary.average,3)+" "+unit+(de?"/Tag":"/day")}</p>
          </div>
          {interval!=="year" && <label className="flex min-h-11 items-center gap-2">
            <input type="checkbox" className="size-5 accent-primary" checked={compare} onChange={e=>setCompare(e.target.checked)}/>
            {de?"Vorjahr":"Prior year"}
          </label>}
        </div>
        {last<0&&!hasPrior?<p className="py-10 text-center text-sm text-muted-foreground">{de?"Keine auswertbaren Messintervalle.":"No usable intervals."}</p>:
        <ChartContainer config={config} onChartResize={setWidth} className={compact?"aspect-auto h-48":"aspect-auto h-56 sm:h-72"}>
          <ComposedChart title={heading+" · "+headingRange+" · "+unit} accessibilityLayer data={chart} margin={{top:10,left:0,right:10,bottom:0}}
            onMouseMove={selectPoint} onClick={selectPoint}>
            <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 4"/>
            <XAxis dataKey="label" axisLine={false} tickLine={false} tickMargin={9} ticks={ticks} minTickGap={10} interval="preserveStartEnd"/>
            <YAxis domain={[0,"auto"]} tickFormatter={v=>axis.format(v)} width={50} axisLine={false} tickLine={false}/>
            <ChartTooltip content={()=>null} cursor={{fill:"var(--muted)",opacity:0.6}}/>
            {line?<Line type="linear" dataKey="current" strokeWidth={3} stroke="var(--color-current)"
              dot={{r:3,fill:"var(--color-current)"}} isAnimationActive={false}/>:
            <Bar dataKey="current" maxBarSize={56} radius={[4,4,0,0]} isAnimationActive={false} minPointSize={2}>
              {rows.map(({range,sample},i)=><Cell key={range.from} fill="var(--color-current)"
                fillOpacity={sample.total===null?0:sample.estimated?0.65:1} stroke={sample.total!==null && i===index?"var(--foreground)":"none"} strokeWidth={1.5}/>)}
            </Bar>}
            {hasPrior && <Line type="linear" dataKey="prior" stroke="var(--color-prior)" strokeWidth={3}
              strokeDasharray="6 3" dot={{r:3,fill:"var(--card)"}} isAnimationActive={false}/>}
          </ComposedChart>
        </ChartContainer>}
        <div className="rounded-xl bg-muted/60 p-3 text-sm">
          <select aria-label={de?"Zeitraum im Diagramm":"Chart period"} value={index} onChange={e=>setSelection(Number(e.target.value))}
            className="mb-2 h-11 w-full min-w-0 rounded-lg border bg-card px-2 font-medium">
            {rows.map(({range},i)=><option key={range.from} value={i}>
              {interval==="day"?date(range.from):label(range.from)+" · "+date(range.from)+" – "+date(range.to)}
            </option>)}
          </select>
          <div aria-live="polite" className="grid grid-cols-1 gap-2 tabular-nums [overflow-wrap:anywhere]">
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <strong><span className="mr-2 inline-block size-3 rounded-sm bg-chart-1"/>{format(amount)}</strong>
              <span className="text-xs text-muted-foreground">{quality(amount)}</span>
            </div>
            {showPrior && <div className="flex flex-wrap items-center justify-between gap-x-3">
              <span><span className="mr-2 inline-block w-4 align-middle border-t-2 border-dashed border-chart-2"/>{de?"Vorjahr":"Prior year"} · {format(prior)}</span>
              <span className="text-xs text-muted-foreground">{prior?quality(prior):(de?"Kein Vergleichszeitraum":"No equivalent period")}</span>
            </div>}
            {showPrior && delta!==null && <p className="text-xs font-medium text-primary">
              {de?"Veränderung zum Vorjahr":"Year-on-year change"} · {amount.estimated||prior?.estimated?"≈ ":""}{delta>=0.05?"+":""}{num(Math.abs(delta)<0.05?0:delta,1)} %
            </p>}
          </div>
        </div>
        {!compact && stats && <div className="flex flex-wrap justify-between gap-2 text-sm">
          {([stats.min,stats.max]).map((row,i)=><span key={i}>{i?"Max":"Min"} · {label(row.range.from)} <strong>{format(row.sample)}</strong></span>)}
        </div>}
        <p className="text-xs leading-relaxed text-muted-foreground">{de?
          "≈ anteilig berechnet · – keine Daten. Tage zeigen die Abdeckung. Min und Max berücksichtigen nur vollständige Zeiträume.":
          "≈ allocated · – no data. Days indicate coverage. Min and max use complete periods only."}</p>
        <details className="min-w-0 text-sm" onToggle={e=>setExpanded(e.currentTarget.open)}>
          <summary className="cursor-pointer py-3 font-medium">{de?"Alle Werte anzeigen":"View all values"}</summary>
          {expanded && <DataTable key={interval+showPrior} data={tableRows} columns={columns} label={heading}/>}
        </details>
      </>}
    </Card>
    {!compact && !!data.length && <AnalyticsSummary data={data} unit={unit} today={today} year={Number((interval==="year"?active.range.to:window.to).slice(0,4))}/>}
  </div>
}
