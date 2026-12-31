import { diff, shift, series, usage, type Range } from "./dashboard.ts"

export type Interval = "day" | "week" | "month" | "quarter" | "year"
export type History = ReturnType<typeof series>
export type Sample = ReturnType<typeof usage>
export type ReadingLike = {reading_date:string, value:number}

export function history(rows:ReadingLike[]) {
  return series(rows.map(({reading_date:day,value})=>({day,value})))
}

export function january(year:number) {
  return String(year).padStart(4,"0")+"-01-01"
}
function monthStart(year:number,month:number) {
  return january(year+Math.floor(month/12)).slice(0,5)+String(month%12+1).padStart(2,"0")+"-01"
}

function monday(day:string) {
  return shift(day,-((new Date(day).getUTCDay()+6)%7))
}

export function weekOf(day:string) {
  const start=monday(day)
  const year=Number(shift(start,3).slice(0,4))
  return {year,week:1+diff(monday(shift(january(year),3)),start)/7}
}

// Each page contains at most 14 points, including empty periods.
export function pageRange(interval:Interval, anchor:string, offset=0):Range {
  const year=Number(anchor.slice(0,4))
  if (interval==="day" || interval==="week") {
    const size=interval==="day"?1:7
    const to=shift(size===1?anchor:shift(monday(anchor),6),offset*14*size)
    return {from:shift(to,1-14*size),to}
  }
  const span=interval==="year"?8:1
  const end=year+offset*span
  return {from:january(end-span+1),to:shift(january(end+1),-1)}
}

function prior(range:Range,interval:Interval):Range|null {
  const year=Number(range.from.slice(0,4))-1
  if (interval==="week") {
    const iso=weekOf(range.from)
    const from=shift(monday(shift(january(iso.year-1),3)),(iso.week-1)*7)
    return weekOf(from).year===iso.year-1?{from,to:shift(from,6)}:null
  }
  const from=january(year).slice(0,4)+range.from.slice(4)
  if (interval==="day") return new Date(from).toISOString().slice(0,10)===from?{from,to:from}:null
  return {from,to:shift(monthStart(year,Number(range.to.slice(5,7))),-1)}
}

export function complete(s:Sample) {
  return !s.invalid && s.days===s.length && s.total!==null
}

export function points(data:History,interval:Interval,window:Range) {
  const rows=[]
  for(let from=window.from;from<=window.to;) {
    const step={day:0,week:0,month:1,quarter:3,year:12}[interval]
    const next=step?monthStart(Number(from.slice(0,4)),Number(from.slice(5,7))-1+step)
      :shift(from,interval==="week"?7:1)
    const range={from,to:shift(next,-1)}
    const previous=prior(range,interval)
    const sample=usage(data,range)
    const reference=previous?usage(data,previous):null
    rows.push({range,sample,reference,previous})
    from=next
  }
  return rows
}

export function rolling(data:History,end:string,days:number) {
  const sample=usage(data,{from:shift(end,-days),to:shift(end,-1)})
  return complete(sample)?sample:null
}

export function outlook(data:History,today:string) {
  const last=data.at(-1)?.end
  if (!last || last>today) return null
  const windows=[7,30,90].map(days=>({days,sample:rolling(data,last,days)}))
  // Prefer a complete month. Sparse monthly readings may need the longer window.
  const basis=diff(last,today)<=7 ? windows.find(({days,sample})=>
    days>=30 && sample && data.filter(i=>i.rate!==null && i.end>shift(last,-days)).length>=2
  ) : undefined
  return {last,windows,basis:basis?.days,forecast:basis?.sample?.average!=null?basis.sample.average*30:null}
}

export function extremes(rows:ReturnType<typeof points>) {
  const full=rows.filter(r=>complete(r.sample)).sort((a,b)=>a.sample.total!-b.sample.total!)
  return full.length>=2?{min:full[0],max:full.at(-1)!}:null
}
