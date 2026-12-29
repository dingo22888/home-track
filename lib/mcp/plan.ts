import { assess, validDay, type Point } from "../reading-check.ts"

export type Entry = { day: string; value: number; ref?: string; uncertain?: boolean }
export type Status = "ready" | "uncertain" | "invalid_date" | "invalid_value" | "duplicate" | "conflict" | "lower" | "aboveNext" | "high" | "inconsistent"
export type Decision = Entry & { status: Status; index: number }

// Evaluate the whole block chronologically. Never resolve two different
// readings on one day by silently taking whichever arrived first.
export function plan(entries: Entry[], history: Point[], today: string): Decision[] {
  const rows = entries.map((entry, index): Decision => {
    let status: Status = "ready"
    if (entry.uncertain) status = "uncertain"
    else if (!validDay(entry.day) || entry.day < "1900-01-01" || entry.day > today) status = "invalid_date"
    else if (!Number.isFinite(entry.value) || entry.value < 0 ||
      entry.value > Number.MAX_SAFE_INTEGER || Number(entry.value.toFixed(6)) !== entry.value) status = "invalid_value"
    return { ...entry, index, status }
  })
  const groups = new Map<string, Decision[]>()
  for (const row of rows) {
    if (row.status !== "ready") continue
    groups.set(row.day, [...(groups.get(row.day) ?? []), row])
  }
  for (const [day, group] of groups) {
    const known = history.filter(p => p.day === day)
    const conflict = group.some(r => r.value !== group[0].value)
    group.forEach((r, i) => {
      if (known.length) r.status = known.every(p => p.value === r.value) ? "duplicate" : "conflict"
      else if (conflict) r.status = "conflict"
      else if (i) r.status = "duplicate"
    })
  }
  const candidates = rows.filter(r => r.status === "ready").sort((a,b) => a.day.localeCompare(b.day))
  const timeline = [...history].sort((a,b) => a.day.localeCompare(b.day))
  for (const row of candidates) {
    const previous = timeline.filter(p => p.day < row.day).at(-1)
    const next = timeline.find(p => p.day > row.day)
    if (previous && row.value < previous.value) row.status = "lower"
    else if (next && row.value > next.value) row.status = "aboveNext"
  }
  const pending = candidates.filter(r => r.status === "ready")
  for (let i=1; i<pending.length; i++) {
    const a = pending[i-1], b = pending[i]
    if (a.value > b.value && !timeline.some(p => p.day > a.day && p.day < b.day)) {
      a.status = b.status = "inconsistent"
    }
  }
  for (const row of pending) {
    if (row.status !== "ready") continue
    const ix = timeline.findIndex(p => p.day > row.day)
    const pos = ix < 0 ? timeline.length : ix
    const { warning } = assess(row.day, row.value, {
      earlier:timeline[pos-2] ?? null, previous:timeline[pos-1] ?? null, same:null, next:timeline[pos] ?? null,
    })
    if (warning) row.status = warning
    else timeline.splice(pos,0,{day:row.day,value:row.value})
  }
  return rows
}

export function usage(points: Point[], from: string, to: string) {
  const range = points.filter(p => p.day >= from && p.day <= to).sort((a,b) => a.day.localeCompare(b.day))
  const first = range[0], last = range.at(-1)
  if (!last || !first || first.day === last.day) return { error:"insufficient_readings" }
  if (range.some((p,i) => i > 0 && (range[i-1].value > p.value || range[i-1].day === p.day)))
    return {error:"ambiguous_or_meter_reset"}
  return {first,last,consumption:Number((last.value - first.value).toFixed(6)),
    days:(Date.parse(last.day)-Date.parse(first.day))/86400000}
}
