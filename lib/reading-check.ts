export type Point = { day: string; value: number }
export type Neighbors = {
  earlier: Point | null
  previous: Point | null
  same: Point | null
  next: Point | null
}

export function todayBerlin() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
  }).format(new Date())
}

export function validDay(day: string) {
  return /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(day) && day >= "0001-01-01" &&
    Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day
}

export function parseMeter(text: string, de: boolean) {
  const pattern = de ? /^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d+)?$/ : /^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?$/
  if (!pattern.test(text)) return null
  const normalized = de ? text.replaceAll(".", "").replace(",", ".") : text.replaceAll(",", "")
  const value = Number(normalized)
  // Reject inputs that would silently lose digits during conversion.
  const canonical = normalized.replace(/^0+(?=\d)/, "").replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "")
  return value <= Number.MAX_SAFE_INTEGER && value.toString() === canonical ? value : null
}

// ISO calendar days avoid 23/25-hour intervals around DST changes.
function days(start: string, end: string) {
  return (Date.parse(end) - Date.parse(start)) / 86400000
}

export function assess(day: string, value: number, { earlier, previous, next }: Neighbors) {
  const delta = previous ? value - previous.value : null
  const count = previous ? days(previous.day, day) : 0
  const daily = delta !== null && count > 0 ? delta / count : null
  const reference = previous && earlier && previous.day > earlier.day
    ? (previous.value - earlier.value) / days(earlier.day, previous.day) : 0
  const warning: "lower" | "aboveNext" | "high" | null = delta !== null && delta < 0 ? "lower"
    : next && value > next.value ? "aboveNext"
    : daily !== null && reference > 0 && daily > reference * 3 ? "high" : null
  return { delta, daily, count, warning } as const
}
