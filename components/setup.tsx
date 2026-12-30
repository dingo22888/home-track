"use client"

import { useState } from "react"
import { Check } from "lucide-react"
import { toast } from "sonner"
import { createHousehold } from "@/lib/actions"
import { useHousehold } from "@/lib/household-context"
import { useI18n } from "@/lib/i18n"
import type { Consumer } from "@/lib/types"
import { Button } from "./ui/button"
import { Card,CardHeader,CardTitle,CardDescription,CardContent } from "./ui/card"
import { Input } from "./ui/input"
import { ConsumerFormDialog } from "./consumer-form-dialog"
import { ReadingFormDialog } from "./reading-form-dialog"

export function Setup({meters,onSuccess}:{meters:Consumer[],onSuccess:()=>void}) {
  const {activeHousehold,refresh,setActiveHouseholdId} = useHousehold()
  const {language,t} = useI18n()
  const de = language==="de"
  const [busy,setBusy] = useState(false)
  const [add,setAdd] = useState(false)
  const [meter,setMeter] = useState<Consumer|null>(null)
  const steps = de?["Haushalt","Zähler","Ablesung"]:["Household","Meter","Reading"]
  const step = !activeHousehold?0:meters.length?2:1
  const titles = de?["Willkommen bei HomeTrack","Lege deinen ersten Zähler an","Erfasse deinen ersten Zählerstand"]
    :["Welcome to HomeTrack","Add your first meter","Record your first reading"]
  const hints = de?["Gib deinem privaten Haushalt einen Namen. Die Person, die dich eingeladen hat, erhält keinen Zugriff.",
    "Wähle zum Beispiel Strom, Gas oder Wasser und prüfe die Einheit auf dem Zähler.",
    "Wähle einen Zähler und gib den angezeigten Stand mit dem Ablesedatum ein. Nach der zweiten Ablesung siehst du den Verbrauch."]
    :["Name your private household. The person who invited you gets no access.",
      "Choose electricity, gas or water, for example. Check the unit on your meter.",
      "Select a meter and enter the displayed value and date. Consumption appears after your second reading."]
  return <Card className="mx-auto w-full max-w-2xl">
    <CardHeader>
      <ol className="mb-4 grid grid-cols-3 gap-2 text-xs sm:text-sm">
        {steps.map((label,i)=><li key={label} aria-current={step===i?"step":undefined}
          className={"flex items-center gap-1 border-t-4 pt-2 "+(i<=step?"border-primary text-primary":"text-muted-foreground")}>
          {i<step?<Check size={14}/>:i+1} {label}
        </li>)}
      </ol>
      <CardTitle className="text-xl">{titles[step]}</CardTitle>
      <CardDescription>{hints[step]}</CardDescription>
    </CardHeader>
    <CardContent className="grid gap-3">
      {!activeHousehold?<form className="grid gap-4" onSubmit={async e=>{
        e.preventDefault()
        const label = String(new FormData(e.currentTarget).get("name")).trim()
        if (!label || busy) return
        setBusy(true)
        try {
          const result = await createHousehold(label,null)
          if (result.error) throw Error()
          setActiveHouseholdId(result.data)
          await refresh()
        } catch {toast.error(de?"Bitte Seite neu laden und Haushalt prüfen.":"Reload to check your household.")} finally {setBusy(false)}
      }}>
        <label className="grid gap-2 text-sm">{de?"Name des Haushalts":"Household name"}
          <Input name="name" required maxLength={255} pattern=".*\S.*" placeholder={de?"z. B. Zuhause":"e.g. Home"}/></label>
        <Button className="h-11" disabled={busy}>{t("Create household")}</Button>
      </form>:<>
        {meters.map(m=><Button className="h-auto min-h-11 whitespace-normal break-all" key={m.id} onClick={()=>setMeter(m)}>{m.name} · {m.unit} →</Button>)}
        <Button className="h-11" variant={meters.length?"outline":"default"} onClick={()=>setAdd(true)}>{t("Add consumer")}</Button>
        {add && <ConsumerFormDialog open onOpenChange={setAdd} householdId={activeHousehold.id} onSuccess={onSuccess}/>}
        {meter && <ReadingFormDialog open onOpenChange={v=>{if (!v) setMeter(null)}} consumerId={meter.id} consumerName={meter.name} unit={meter.unit} onSuccess={onSuccess}/>}
      </>}
    </CardContent>
  </Card>
}
