"use client"

import { useState } from "react"
import { complete, outlook, pageRange, points, type History } from "@/lib/analytics"
import { useI18n } from "@/lib/i18n"
import { Card } from "./ui/card"

const colors=["var(--chart-1)","var(--chart-2)","var(--chart-4)","var(--chart-5)"]

export function AnalyticsSummary({data,unit,today,year}:{
  data:History,unit:string,today:string,year:number
}) {
  const {language,locale,formatNumber:num,formatDate:date}=useI18n()
  const de=language==="de"
  const result=outlook(data,today)
  const [picked,setPicked]=useState<string>()
  const month=new Intl.DateTimeFormat(locale,{month:"short",timeZone:"UTC"})
  const start=Math.max(year-4,Math.min(year,Number(data[0].start.slice(0,4))))
  const years=Array.from({length:year-start+1},(_,i)=>year-i)
  const grid=years.map(y=>points(data,"month",pageRange("month",y+"-01-01")))
  const cells=grid.flat()
  const max=Math.max(...cells.map(r=>r.sample.average??0))
  const selected=cells.find(r=>r.range.from===picked)??grid[0].findLast(r=>r.sample.days>0)??cells[0]
  const quarters=points(data,"quarter",pageRange("quarter",year+"-01-01"))
  const sum=quarters.reduce((s,q)=>s+(q.sample.total??0),0)
  const full=quarters.every(q=>complete(q.sample))
  let pos=0
  const slices=quarters.map(({sample},i)=>{
    const from=pos
    pos+=sum?(sample.total??0)/sum*100:0
    return colors[i]+" "+from+"% "+pos+"%"
  })
  const card="min-w-0 gap-4 p-4 sm:p-5"
  return <>
    <Card className={card}>
      <h3 className="font-semibold">{de?"Tagesdurchschnitt nach Monat":"Daily average by month"} · {unit}</h3>
      <div className="overflow-x-auto">
        <div className="grid grid-cols-6 sm:grid-cols-[3rem_repeat(12,minmax(0,1fr))] items-center gap-1 text-center text-xs">
          <span className="hidden sm:block"/>{grid[0].map(r=><span className="hidden sm:block" key={r.range.from}>{month.format(new Date(r.range.from))}</span>)}
          {grid.map((months,i)=><div className="contents" key={years[i]}>
            <strong className="col-span-6 mt-2 text-left sm:col-span-1 sm:mt-0">{years[i]}</strong>
            {months.map(({sample,range})=>{
              const label=month.format(new Date(range.from))+" "+years[i]+" · "+(sample.average===null?"–":num(sample.average,3)+" "+unit)
              return <button key={range.from} title={label} aria-label={label} aria-pressed={selected.range.from===range.from}
                className="relative grid h-11 place-items-center rounded-lg border font-bold aria-pressed:border-foreground"
                onClick={()=>setPicked(range.from)}>
                <span className="relative z-10 rounded bg-card/95 px-0.5 text-[10px] sm:hidden">{month.format(new Date(range.from))}</span>
                {sample.average===null?<span>–</span>:<>
                  <span className="absolute inset-0 rounded-[inherit] bg-primary" style={{opacity:0.1+0.74*(max?sample.average/max:0)}}/>
                  {!complete(sample)&&<span className="absolute bottom-1 right-1 size-2 rounded-full bg-foreground ring-1 ring-card"/>}
                </>}
              </button>
            })}
          </div>)}
        </div>
      </div>
      <p className="text-sm" aria-live="polite">
        {month.format(new Date(selected.range.from))} {selected.range.from.slice(0,4)} · <strong>
          {selected.sample.average===null?"–":(selected.sample.estimated?"≈ ":"")+num(selected.sample.average,3)+" "+unit+(de?"/Tag":"/day")}
        </strong> · {selected.sample.days}/{selected.sample.length} {de?"Tage":"days"}
      </p>
      <p className="text-xs text-muted-foreground">{de?"Kräftigeres Blau bedeutet höheren Verbrauch. Ein Punkt markiert unvollständige Monate.":"Deeper blue indicates higher use. A dot marks incomplete months."}</p>
    </Card>
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <Card className={card}>
        <h3 className="font-semibold">{de?"Verteilung nach Quartal":"Quarterly breakdown"} · {year}</h3>
        <div className="flex flex-wrap items-center justify-center gap-4">
          {sum>0 && <div aria-hidden className="grid size-32 shrink-0 place-items-center rounded-full" style={{background:"conic-gradient("+slices.join(",")+")"}}>
            <div className="grid size-24 place-content-center rounded-full bg-card text-center text-sm [overflow-wrap:anywhere]"><strong>{num(sum,1)}</strong><small>{unit}</small></div>
          </div>}
          <div className="grid min-w-48 flex-1 gap-3 text-sm tabular-nums">
            {quarters.map(({sample},i)=><div key={i} className="flex flex-wrap items-center gap-2">
              <span className="size-3 rounded-sm" style={{backgroundColor:colors[i]}}/>Q{i+1}
              <strong className="ml-auto">{sample.total===null?"–":(sample.estimated?"≈ ":"")+num(sample.total,2)+" "+unit}</strong>
              {sum>0 && sample.total!==null && <span className="w-14 text-right text-muted-foreground">{num(sample.total/sum*100,1)} %</span>}
            </div>)}
          </div>
        </div>
        {!full&&<p className="text-xs text-muted-foreground">{de?"Unvollständiges Jahr. Anteile beziehen sich nur auf erfasste Tage.":"Partial year. Shares use covered days only."}</p>}
      </Card>
      {result && <Card className={card}>
        <h3 className="font-semibold">{de?"Gleitende Tagesmittel":"Rolling daily averages"} · {date(result.last)}</h3>
        <dl className="grid grid-cols-3 gap-2 text-sm">
          {result.windows.map(({days,sample})=><div key={days} className="rounded-lg bg-muted p-2">
            <dt className="text-xs text-muted-foreground">{days} {de?"Tage":"days"}</dt>
            <dd className="mt-1 font-semibold tabular-nums [overflow-wrap:anywhere]">{sample?.average==null?"–":(sample.estimated?"≈ ":"")+num(sample.average,3)+" "+unit}</dd>
          </div>)}
        </dl>
        <p className="text-sm">{de?"Prognose für 30 Tage ab letzter Ablesung":"30-day projection from last reading"}</p>
        {result.forecast!==null && <strong className="text-xl text-primary">≈ {num(result.forecast,2)} {unit}</strong>}
        <p className="text-xs leading-relaxed text-muted-foreground">{result.forecast===null?
          (de?"Erfordert 30 oder 90 abgedeckte Tage, zwei Messintervalle und eine Ablesung in den letzten sieben Tagen.":"Requires 30 or 90 covered days, two intervals and a reading within seven days."):
          (de?"Lineare Hochrechnung aus den letzten "+result.basis+" erfassten Tagen. Saison und Wetter bleiben unberücksichtigt.":"Linear projection of the last "+result.basis+" days, without seasonal or weather adjustments.")}</p>
      </Card>}
    </div>
  </>
}
