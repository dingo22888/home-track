"use client"

import { useEffect, useState } from "react"
import { CalendarDays, NotebookPen } from "lucide-react"
import { toast } from "sonner"
import * as api from "@/lib/actions"
import { assess, parseMeter, todayBerlin, validDay, type Neighbors } from "@/lib/reading-check"
import { useI18n } from "@/lib/i18n"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  consumerName?: string
  initialDay?: string
  consumerId: string
  unit: string
  step?: {
    day: string
    index: number
    total: number
    location: string | null
    skip: (existing: boolean) => void
  }
  onSuccess: () => void
}

export function ReadingFormDialog(props: Props) {
  return props.open ? <ReadingEntry key={props.consumerId} {...props} /> : null
}

function ReadingEntry({ onOpenChange, consumerName, consumerId, unit, onSuccess, step, initialDay }: Props) {
  const { t, language, formatNumber, formatDate } = useI18n()
  const de = language === "de"
  const [text, setText] = useState("")
  const [day, setDay] = useState(() => step?.day ?? initialDay ?? todayBerlin())
  const [showNotes, setShowNotes] = useState(false)
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)
  const [confirmed, setConfirmed] = useState(false)
  const [retry, setRetry] = useState(0)
  const [bounds, setBounds] = useState<Neighbors | null>()
  const today = todayBerlin()
  const valid = validDay(day) && day <= today

  useEffect(() => {
    if (!valid) return
    let stale = false
    const timer = setTimeout(() => {
      api.readingContext(consumerId, day)
        .then(data => { if (!stale) setBounds(data) })
        .catch(() => { if (!stale) setBounds(null) })
    }, day === today ? 0 : 250)
    return () => { stale = true; clearTimeout(timer) }
  }, [consumerId, day, valid, today, retry])

  const value = parseMeter(text, de)
  const result = bounds && !bounds.same && value !== null ? assess(day, value, bounds) : null
  const warning = result?.warning
  const ready = valid && result && (!warning || confirmed) && !saving
  const amount = (n: number) => formatNumber(n, 6) + " " + unit
  const message = warning === "lower"
    ? (de ? "Der Stand ist niedriger als zuvor. Bei einem Zählerwechsel beginnt eine neue Reihe." : "Reading below the previous one. A meter reset starts a new series.")
    : warning === "aboveNext"
      ? (de ? "Der Stand liegt über der nächsten Ablesung. Prüfe den Nachtrag." : "Reading exceeds the following one. Check this entry.")
      : (de ? "Der Tagesverbrauch ist mehr als dreimal so hoch wie im vorherigen Zeitraum." : "Daily usage is more than three times the previous period’s average.")

  async function submit(event: React.FormEvent) {
    event.preventDefault()
    if (!ready) return
    setSaving(true)
    try {
      const response = await api.addReading({
        consumer_id: consumerId, value, reading_date: day, notes: notes || null,
        confirmation: confirmed ? warning : null,
      })
      if ("conflict" in response) {
        setBounds(response.context)
        setConfirmed(false)
        return
      }
      if (response.error) throw new Error()
      if (!step) {
        toast.success(t("Reading saved"))
        onOpenChange(false)
      }
      onSuccess()
    } catch {
      toast.error(de ? "Speichern fehlgeschlagen. Bitte erneut versuchen." : "Could not save. Please retry.")
    } finally { setSaving(false) }
  }

  const last = step && step.index === step.total
  const saveLabel = !step ? t("Save reading") : last
    ? (de ? "Speichern & fertig" : "Save & finish")
    : (de ? "Speichern & weiter" : "Save & next")

  return <Dialog open onOpenChange={open => { if (!saving) onOpenChange(open) }}>
    <DialogContent className={step ? "reading-dialog round-step" : "reading-dialog"}>
      <form className="grid min-w-0 gap-4" onSubmit={submit}>
        <DialogHeader>
          <DialogTitle>{step ? consumerName : t("Add reading")}</DialogTitle>
          <DialogDescription>{step
            ? (de ? `Ableserunde · ${step.index} von ${step.total}` : `Reading round · ${step.index} of ${step.total}`)
            : consumerName || t("Add a meter reading for this consumer.")}</DialogDescription>
          {step && <progress aria-label={de ? "Fortschritt" : "Progress"} max={step.total} value={step.index}
            className="h-1 w-full overflow-hidden rounded-full accent-primary" />}
        </DialogHeader>
        <div className="reading-fields grid min-w-0 grid-cols-1 gap-4">
          <div className="grid gap-2">
            {step && <p className="text-sm text-muted-foreground">{formatDate(day)}{step.location && " · " + step.location}</p>}
            <Label htmlFor="reading-value">{de ? "Zählerstand" : "Meter reading"} ({unit})</Label>
            <Input id="reading-value" type="text" inputMode="decimal" autoComplete="off"
              className="h-12 text-lg font-semibold tabular-nums md:text-lg"
              placeholder={de ? "z. B. 12.345,67" : "e.g. 12,345.67"} required disabled={saving}
              value={text} onChange={event => { setText(event.target.value); setConfirmed(false) }}
              aria-describedby="reading-info" aria-invalid={!!text && value === null} />
            <div id="reading-info" aria-live="polite" className="grid gap-1 rounded-lg bg-muted/60 p-3 text-sm tabular-nums">
              {!day ? <p>{de ? "Wähle das Datum der Ablesung." : "Choose the reading date."}</p> : !valid ? <p className="text-destructive">{de ? "Wähle ein gültiges Datum bis heute." : "Choose a valid date up to today."}</p>
                : bounds === undefined ? <p>{de ? "Lade Zählerstände …" : "Loading readings …"}</p>
                : bounds === null ? <Button type="button" variant="outline" onClick={() => { setBounds(undefined); setRetry(n => n+1) }}>
                  {de ? "Erneut laden" : "Retry loading"}
                </Button>
                : bounds.same ? <p className="font-medium">{de ? "Schon erfasst am" : "Already recorded on"} {formatDate(day)} · {amount(bounds.same.value)}</p>
                : <>
                  {bounds.previous ? <div className="flex flex-wrap justify-between gap-x-2">
                    <span>{de ? "Zuletzt" : "Previous"} · {formatDate(bounds.previous.day)}</span>
                    <strong>{amount(bounds.previous.value)}</strong>
                  </div> : <p>{de ? "Erster Stand · Ausgangswert für den Verbrauch" : "First reading · baseline for usage"}</p>}
                  {bounds.next && <div className="flex flex-wrap justify-between gap-x-2">
                    <span>{de ? "Danach" : "Next"} · {formatDate(bounds.next.day)}</span>
                    <strong>{amount(bounds.next.value)}</strong>
                  </div>}
                  {result && result.delta !== null && result.delta >= 0 && result.daily !== null &&
                    <div className="mt-1 border-t pt-2">
                      <div className="flex flex-wrap justify-between gap-x-2 font-semibold text-primary">
                        <span>{t("Consumption")}</span><span>{amount(result.delta)}</span>
                      </div>
                      <p className="text-xs text-muted-foreground">Ø {formatNumber(result.daily, result.daily < 0.01 ? 6 : 2)} {unit}/{de ? "Tag" : "day"} · {result.count} {de ? result.count === 1 ? "Tag" : "Tage" : result.count === 1 ? "day" : "days"}</p>
                    </div>}
                </>}
              {text && value === null && <p className="text-destructive">{de ? "Bitte eine Zahl wie 123,45 eingeben." : "Enter a number like 123.45."}</p>}
            </div>
            {warning && <div className="rounded-lg border border-amber-500/60 bg-amber-500/10 px-3 pt-3 text-sm">
              <p role="alert">{message}</p>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 font-medium">
                <input type="checkbox" className="size-5 shrink-0" disabled={saving} checked={confirmed}
                  onChange={event => setConfirmed(event.target.checked)} />
                {de ? "Stand geprüft, trotzdem übernehmen" : "Checked, save anyway"}
              </label>
            </div>}
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-2">
            {!step && <Label htmlFor="reading-date">{t("Reading date")}</Label>}
            <div className={step ? "grid" : "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"}>
              {!step && <div className="relative min-w-0">
                <CalendarDays aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground max-[360px]:hidden" />
                <Input id="reading-date" type="date" disabled={saving} required max={today} value={day}
                  className="pl-9 max-[360px]:pl-2"
                  onChange={event => {
                    if (day === event.target.value) return
                    setDay(event.target.value); setBounds(undefined); setConfirmed(false)
                  }} />
              </div>}
              <Button type="button" variant="outline" aria-expanded={showNotes} aria-controls="reading-notes"
                className="px-3" onClick={() => setShowNotes(!showNotes)}>
                <NotebookPen aria-hidden />{de ? "Notizen" : "Notes"}{notes && !showNotes && " •"}
              </Button>
            </div>
            {showNotes && <Textarea id="reading-notes" autoFocus aria-label={t("Notes (optional)")}
              placeholder={t("Any notes about this reading...")} value={notes}
              onChange={event => setNotes(event.target.value)} rows={2} maxLength={10000} disabled={saving} />}
          </div>
        </div>
        <DialogFooter className={step ? "grid grid-cols-[auto_minmax(0,1fr)]" : undefined}>
          {step && <Button type="button" disabled={saving} variant="ghost" className="px-2"
            onClick={() => step.skip(!!bounds?.same)}>
            {bounds?.same ? (de ? "Weiter" : "Next") : (de ? "Überspringen" : "Skip")}
          </Button>}
          <Button type="submit" className="w-full whitespace-normal px-2" disabled={!ready}>{saving ? t("Saving...") : saveLabel}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  </Dialog>
}
