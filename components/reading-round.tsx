"use client"

import { useEffect, useState } from "react"
import { ArrowDown, ArrowUp, CheckCircle2 } from "lucide-react"
import { recordedMeters } from "@/lib/actions"
import { useI18n } from "@/lib/i18n"
import { todayBerlin, validDay } from "@/lib/reading-check"
import { advance, orderedIds, retrySkipped, startRound, type Round } from "@/lib/reading-round"
import type { Consumer } from "@/lib/types"
import { ReadingFormDialog } from "./reading-form-dialog"
import { Button } from "./ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "./ui/dialog"
import { Input } from "./ui/input"

export function ReadingRound({ meters, onClose }: {
  meters: Consumer[]
  onClose: (changed: boolean) => void
}) {
  const { language, formatDate, t } = useI18n()
  const de = language === "de"
  const household = meters[0].household_id
  const key = "hometrack-round-order:" + household
  const [order, setOrder] = useState(() => {
    let preference: unknown
    try { preference = JSON.parse(localStorage.getItem(key) || "[]") } catch { /* Storage is optional. */ }
    return orderedIds(meters.map(m => m.id), preference)
  })
  const [day, setDay] = useState(todayBerlin)
  const [recorded, setRecorded] = useState<string[] | null>()
  const [retry, setRetry] = useState(0)
  const [round, setRound] = useState<Round>()
  const today = todayBerlin()
  const valid = validDay(day) && day <= today
  useEffect(() => {
    if (!valid) return
    let stale = false
    const timer = setTimeout(() => {
      recordedMeters(household, day)
        .then(ids => { if (!stale) setRecorded(ids) })
        .catch(() => { if (!stale) setRecorded(null) })
    }, day === today ? 0 : 250)
    return () => { stale = true; clearTimeout(timer) }
  }, [day, household, valid, today, retry])

  const byId = new Map(meters.map(m => [m.id, m]))
  const close = () => onClose(!!round?.saved.length)
  const title = de ? "Ableserunde" : "Reading round"
  const current = round && byId.get(round.pending[0])
  if (current && round) {
    return <ReadingFormDialog key={current.id} open consumerId={current.id} consumerName={current.name}
      unit={current.unit} onOpenChange={open => { if (!open) close() }}
      onSuccess={() => setRound(advance(round, "saved"))}
      step={{ day, index: round.total - round.pending.length + 1, total: round.total,
        location: current.location,
        skip: existing => setRound(advance(round, existing ? "existing" : "skipped")) }} />
  }

  const plan = startRound(order, recorded || [])
  function move(index: number, offset: number) {
    const next = [...order]
    const [item] = next.splice(index, 1)
    next.splice(index + offset, 0, item)
    setOrder(next)
  }
  return <Dialog open onOpenChange={open => { if (!open) close() }}>
    <DialogContent className="reading-plan">
      <DialogHeader>
        <DialogTitle>{round ? (de ? "Zusammenfassung" : "Summary") : title}</DialogTitle>
        <DialogDescription>{round ? formatDate(day) : de
          ? "Lege Datum und Reihenfolge fest. Jeder Stand wird sofort gespeichert."
          : "Choose the date and order. Each reading is saved immediately."}</DialogDescription>
      </DialogHeader>
      {round ? <>
        <p role="status" className="font-medium">{de
          ? `${round.saved.length} gespeichert · ${round.existing.length} bereits erfasst · ${round.skipped.length} offen`
          : `${round.saved.length} saved · ${round.existing.length} recorded earlier · ${round.skipped.length} pending`}</p>
        <ul className="divide-y">{order.map(id =>
          <li key={id} className="flex items-center justify-between gap-2 py-3">
            <span>{byId.get(id)?.name}</span>
            <span className="shrink-0 text-sm text-muted-foreground">{round.skipped.includes(id)
              ? (de ? "Übersprungen" : "Skipped") : round.saved.includes(id)
              ? (de ? "Gespeichert" : "Saved") : (de ? "Bereits erfasst" : "Already recorded")}</span>
          </li>)}</ul>
        {!!round.skipped.length && <Button onClick={() => setRound(retrySkipped(round))}>
          {de ? "Offene Zähler nachholen" : "Retry skipped meters"}
        </Button>}
        <Button variant={round.skipped.length ? "outline" : "default"} onClick={close}>{de ? "Fertig" : "Done"}</Button>
      </> : <>
        <label className="grid min-w-0 grid-cols-1 gap-2 text-sm font-medium">{t("Reading date")}
          <Input type="date" id="reading-date" max={today} value={day} onChange={event => {
            if (event.target.value === day) return
            setDay(event.target.value)
            setRecorded(undefined)
          }} />
        </label>
        <ol className="divide-y">{order.map((id, index) => {
          const item = byId.get(id)!
          const done = recorded?.includes(id)
          return <li key={id} className="flex items-center gap-1 py-1">
            <div className="min-w-0 flex-1">
              <div className="font-medium">{item.name}</div>
              <div className="text-sm text-muted-foreground">{done ? (de ? "Bereits erfasst" : "Already recorded") : item.location || item.unit}</div>
            </div>
            {done && <CheckCircle2 className="size-4 text-primary" />}
            {[-1,1].map(offset => {
              const up = offset < 0
              const Icon = up ? ArrowUp : ArrowDown
              return <Button key={offset} variant="ghost" className="size-11" size="icon"
                disabled={up ? index === 0 : index === order.length - 1}
                aria-label={item.name + (de ? up ? " nach oben" : " nach unten" : up ? " up" : " down")}
                onClick={() => move(index, offset)}><Icon /></Button>
            })}
          </li>
        })}</ol>
        {!valid ? <p role="alert">{de ? "Wähle ein gültiges Datum bis heute." : "Choose a valid date up to today."}</p>
          : recorded === null ? <Button onClick={() => {setRecorded(undefined); setRetry(n => n+1)}}>{de ? "Erneut laden" : "Retry"}</Button>
          : !recorded ? <p role="status">{de ? "Prüfe Ablesungen …" : "Checking readings …"}</p>
          : !plan.total ? <p role="status">{de ? "Alle Zähler sind für diesen Tag erfasst." : "All meters recorded for this date."}</p>
          : <Button onClick={() => {
            try { localStorage.setItem(key, JSON.stringify(order)) } catch { /* Continue without persistence. */ }
            setRound(plan)
          }}>{de ? "Runde starten" : "Start round"} · {plan.total} {de ? "Zähler" : plan.total === 1 ? "meter" : "meters"}</Button>}
      </>}
    </DialogContent>
  </Dialog>
}
