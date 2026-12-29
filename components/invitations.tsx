"use client"

import { useEffect, useState } from "react"
import { activeInvites, invite, revokeInvite } from "@/lib/invitations"
import { useI18n } from "@/lib/i18n"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from "@/components/ui/card"
import { toast } from "sonner"

export function Invitations() {
  const { language, formatDate } = useI18n()
  const de = language === "de"
  const [list,setList] = useState<Awaited<ReturnType<typeof activeInvites>>>(null)
  const [label,setLabel] = useState("")
  const [link,setLink] = useState("")
  const [busy,setBusy] = useState(false)
  useEffect(() => { activeInvites().then(setList) }, [])
  if (!list) return null
  return <Card>
    <CardHeader>
      <CardTitle>{de ? "Person einladen" : "Invite someone"}</CardTitle>
      <CardDescription>{de ? "Eingeladene wählen ihre E-Mail-Adresse selbst und erstellen einen eigenen Haushalt. Dein Haushalt bleibt privat. Jeder Link gilt sieben Tage und kann einmal verwendet werden." : "Invitees choose their own email address and create a private household. Yours stays private. Each link works once within seven days."}</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <form className="flex flex-col items-start gap-4" onSubmit={async e=>{
        e.preventDefault()
        setBusy(true)
        setLink("")
        try {
          const token = await invite(label)
          if (!token) return toast.error(de ? "Bitte gib einen Namen ein." : "Enter a name.")
          setLink(window.location.origin + "/invite#" + token)
          setList(await activeInvites())
        } finally { setBusy(false) }
      }}>
        <div className="grid w-full gap-2">
        <label htmlFor="invite-label" className="text-sm font-medium">{de?"Name zur Zuordnung":"Invitation label"}</label>
        <Input id="invite-label" maxLength={100} placeholder={de ? "z. B. Andy" : "e.g. Andy"} required value={label} onChange={e=>{setLabel(e.target.value); setLink("")}} />
        </div>
        <Button disabled={busy || !label.trim()}>{de ? "Einladungslink erstellen" : "Create invitation link"}</Button>
      </form>
      {link && <div className="space-y-4 rounded-lg bg-muted p-4">
        <p className="text-sm">{de ? "Teile den Link privat mit" : "Share privately with"} {label}</p>
        <Input readOnly value={link} onFocus={e=>e.target.select()} aria-label="Link" />
        <Button variant="outline" onClick={async()=>{await navigator.clipboard.writeText(link);toast.success(de?"Kopiert":"Copied")}}>{de ? "Link kopieren" : "Copy link"}</Button>
      </div>}
      {list.map(row=><div key={row.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="break-all">{row.label} · {de ? "bis" : "until"} {formatDate(row.expires)}</span>
        <Button variant="outline" size="sm" onClick={async()=>{await revokeInvite(row.id);setLink("");setList(await activeInvites())}}>{de ? "Widerrufen" : "Revoke"}</Button>
      </div>)}
    </CardContent>
  </Card>
}
