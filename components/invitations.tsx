"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { type invitationHistory, invite, revokeInvite } from "@/lib/invitations"
import { useI18n } from "@/lib/i18n"
import { Button } from "./ui/button"
import { Input } from "./ui/input"
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from "./ui/card"
import { toast } from "sonner"

type Links = NonNullable<Awaited<ReturnType<typeof invitationHistory>>>

export function Invitations({list}:{list:Links}) {
  const { language, formatDateTime } = useI18n()
  const de = language === "de"
  const router = useRouter()
  const [label,setLabel] = useState("")
  const [days,setDays] = useState(7)
  const [created,setCreated] = useState<{label:string,url:string}|null>(null)
  const [busy,setBusy] = useState(false)
  const states = de ? {open:"Offen bis",accepted:"Eingelöst am",expired:"Abgelaufen am",revoked:"Widerrufen am"}
    : {open:"Open until",accepted:"Accepted on",expired:"Expired on",revoked:"Revoked on"}
  const error = ()=>toast.error(de?"Aktion fehlgeschlagen. Bitte erneut versuchen.":"Action failed. Please try again.")
  async function update(row?:Links[number], revoke=false) {
    if (busy) return
    if (row && !confirm(row.label+" · "+(revoke?(de?"Link widerrufen?":"Revoke link?"):
      de?"Link für "+days+" Tag(e) erneuern? Der alte Link wird ungültig.":"Renew for "+days+" day(s)? The old link will stop working."))) return
    setBusy(true)
    try {
      if (row && revoke) {
        if (!await revokeInvite(row.id)) return void error()
        if (row.label===created?.label) setCreated(null)
        toast.success(de?"Link widerrufen":"Link revoked")
      } else {
        const name = row?.label || label.trim()
        const token = await invite(name,days,row?.id)
        if (!token) return void error()
        setCreated({label:name,url:window.location.origin+"/invite#"+token})
        if (!row) setLabel("")
        document.getElementById("invite-label")?.scrollIntoView({block:"center"})
      }
    } catch {error()} finally {setBusy(false);router.refresh()}
  }
  return <Card>
    <CardHeader>
      <CardTitle>{de?"Person einladen":"Invite someone"}</CardTitle>
      <CardDescription>{de?"Jeder Link funktioniert einmal. Eingeladene wählen ihre E-Mail-Adresse und richten einen eigenen Haushalt ein.":"Each link works once. Invitees choose their email and set up a private household."}</CardDescription>
    </CardHeader>
    <CardContent className="grid min-w-0 grid-cols-1 gap-5">
      <form className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_auto_auto]" onSubmit={e=>{e.preventDefault();void update()}}>
        <label className="grid gap-2 text-sm">{de?"Name zur Zuordnung":"Invitation label"}
          <Input className="h-11" id="invite-label" maxLength={100} placeholder={de?"z. B. Andy":"e.g. Andy"} required value={label} onChange={e=>setLabel(e.target.value)}/>
        </label>
        <label className="grid gap-2 text-sm">{de?"Gültigkeit":"Validity"}
          <select className="h-11 rounded-lg border bg-background px-3" value={days} onChange={e=>setDays(Number(e.target.value))}>
            {[1,3,7,14,30].map(n=><option key={n} value={n}>{n} {de?(n===1?"Tag":"Tage"):(n===1?"day":"days")}</option>)}
          </select>
        </label>
        <Button className="h-11" disabled={busy || !label.trim()}>{de?"Link erstellen":"Create link"}</Button>
      </form>
      {created && <div role="status" className="grid min-w-0 grid-cols-1 gap-3 rounded-xl bg-muted p-4">
        <p className="break-all font-medium">{de?"Privater Link für ":"Private link for "}{created.label}</p>
        <Input readOnly value={created.url} onFocus={e=>e.target.select()} aria-label="Link" />
        <p className="text-sm">{de?"Jetzt teilen oder kopieren. Der Link wird nur einmal angezeigt.":"Share or copy now. The link is only displayed once."}</p>
        <div className="flex flex-wrap gap-2">
          <Button onClick={async()=>{try {await navigator.clipboard.writeText(created.url);toast.success(de?"Kopiert":"Copied")} catch {error()}}}>{de?"Kopieren":"Copy"}</Button>
          {typeof navigator.share==="function" && <Button variant="outline" onClick={()=>navigator.share({title:"HomeTrack",url:created.url}).catch(e=>{if(e.name!=="AbortError") error()})}>{de?"Teilen":"Share"}</Button>}
          <Button asChild variant="outline"><a target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text="+encodeURIComponent((de?"Deine Einladung zu HomeTrack":"Your HomeTrack invitation")+"\n"+created.url)}>WhatsApp</a></Button>
        </div>
      </div>}
      {!list.length && <p className="text-sm text-muted-foreground">{de?"Keine Einladungen vorhanden.":"No invitations yet."}</p>}
      {list.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm">
        <div className="min-w-0"><strong className="break-all">{row.label}</strong>
          <p className={row.status==="open"?"text-primary":"text-muted-foreground"}>{states[row.status]} {formatDateTime(row.stamp)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {(row.status==="open"||row.status==="expired") && <Button className="min-h-11" variant="outline" disabled={busy} onClick={()=>update(row)}>{de?"Erneuern":"Renew"}</Button>}
          {row.status==="open" && <Button className="min-h-11" variant="ghost" disabled={busy} onClick={()=>update(row,true)}>{de?"Widerrufen":"Revoke"}</Button>}
        </div>
      </div>)}
    </CardContent>
  </Card>
}
