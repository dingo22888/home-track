import { validDay, type Point } from "./reading-check.ts"

export type Period = "month" | "quarter" | "year" | "custom"
export type Range = { from:string; to:string }
const day = 86400000
export const diff = (from:string,to:string) => (Date.parse(to)-Date.parse(from))/day
const iso = (ms:number) => new Date(ms).toISOString().slice(0,10)
export const shift = (date:string,n:number) => iso(Date.parse(date)+n*day)

function months(date:string,n:number,end=false) {
  const d = new Date(date)
  const first = Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n,1)
  const last = Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n+1,0)
  return iso(end ? last : Math.min(last,first+(d.getUTCDate()-1)*day))
}

export function calendar(today:string,period:Exclude<Period,"custom">,offset:number):Range {
  const size = {month:1,quarter:3,year:12}[period]
  const from = months(today.slice(0,8)+"01",offset*size-new Date(today).getUTCMonth()%size)
  return {from,to:offset===0?today:months(from,size-1,true)}
}

export function validRange({from,to}:Range,today:string) {
  return validDay(from) && validDay(to) && from>="1900-01-01" && from<=to && to<=today
}

export function baseline({from,to}:Range,period:Period,year:boolean):Range {
  if (!year && period==="custom") return {from:shift(from,-diff(from,to)-1),to:shift(from,-1)}
  const n = year ? -12 : period==="quarter" ? -3 : period==="month" ? -1 : -12
  const full = period!=="custom" && shift(to,1).endsWith("-01")
    && (period==="month" || (new Date(to).getUTCMonth()+1)%(period==="quarter"?3:12)===0)
  return {from:months(from,n),to:months(to,n,full)}
}

// Match the detail chart: a reading marks the start of its day. Allocate only between observed
// endpoints. Never extrapolate, or bridge an ambiguous reading or a reset.
export function series(points:Point[]) {
  const sorted = [...points].sort((a,b)=>a.day.localeCompare(b.day))
  const unique:Point[] = []
  const conflicts = new Set<string>()
  for (const point of sorted) {
    const prev = unique.at(-1)
    if (prev?.day!==point.day) unique.push(point)
    else if (prev.value!==point.value) conflicts.add(point.day)
  }
  return unique.slice(1).map((p,i)=>{
    const a=unique[i]
    const days=diff(a.day,p.day)
    const invalid=conflicts.has(a.day)||conflicts.has(p.day)||p.value<a.value
    return {start:a.day,end:p.day,rate:invalid?null:(p.value-a.value)/days}
  })
}

export function usage(intervals:ReturnType<typeof series>,range:Range) {
  const start = range.from
  const end = shift(range.to,1)
  let days=0,total=0,estimated=false,invalid=false
  for (const interval of intervals) {
    const left=interval.start>start?interval.start:start
    const right=interval.end<end?interval.end:end
    if (right<=left) continue
    if (interval.rate===null) {invalid=true;continue}
    const length=diff(left,right)
    days+=length
    total+=interval.rate*length
    if (left!==interval.start || right!==interval.end) estimated=true
  }
  return {days,length:diff(start,end),total:days?total:null,average:days?total/days:null,estimated,invalid}
}

export function compare(intervals:ReturnType<typeof series>,range:Range,reference:Range,today?:string) {
  const now=usage(intervals,range)
  const before=usage(intervals,reference)
  const change=now.average!==null && before.average!==null && before.average>0 &&
    !now.invalid && !before.invalid && now.days===now.length-(range.to===today?1:0) && before.days===before.length
    ? (now.average/before.average-1)*100:null
  const recent=intervals.filter(i=>i.end<=range.to)
  const last=recent.at(-1),prev=recent.at(-2)
  const high=last && last.end>=range.from && last.rate!==null && prev?.rate && last.rate>prev.rate*3
  return {now,before,change,high:!!high}
}

// A gap in the history stays a gap in the chart.
export function trend(intervals:ReturnType<typeof series>,range:Range) {
  const count=diff(range.from,range.to)+1
  const n=Math.min(16,count)
  return Array.from({length:n},(_,i)=>{
    const from=shift(range.from,Math.floor(count*i/n))
    const to=shift(range.from,Math.floor(count*(i+1)/n)-1)
    const result=usage(intervals,{from,to})
    return result.invalid?null:result.average
  })
}
