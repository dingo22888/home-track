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
  const [email,setEmail] = useState("")
  const [link,setLink] = useState("")
  const [busy,setBusy] = useState(false)
  useEffect(() => { activeInvites().then(setList) }, [])
  if (!list) return null
  return <Card>
    <CardHeader>
      <CardTitle>{de ? "Person einladen" : "Invite someone"}</CardTitle>
      <CardDescription>{de ? "Eingeladene erstellen ihren eigenen Haushalt. Dein Haushalt bleibt privat. Jeder Link gilt sieben Tage und kann einmal verwendet werden." : "Invitees create their own household. Yours stays private. Each link works once within seven days."}</CardDescription>
    </CardHeader>
    <CardContent className="space-y-4">
      <form className="flex flex-wrap gap-2" onSubmit={async e=>{
        e.preventDefault()
        setBusy(true)
        setLink("")
        try {
          const token = await invite(email)
          if (!token) return toast.error(de ? "Adresse ungültig oder bereits vergeben." : "Invalid email or account already exists.")
          setLink(window.location.origin + "/invite#" + token)
          setList(await activeInvites())
        } finally { setBusy(false) }
      }}>
        <Input type="email" placeholder="name@example.com" aria-label="E-Mail" required value={email} onChange={e=>{setEmail(e.target.value); setLink("")}} />
        <Button disabled={busy}>{de ? "Einladungslink erstellen" : "Create invitation link"}</Button>
      </form>
      {link && <div className="space-y-2">
        <p className="text-sm">{de ? "Teile den Link privat mit" : "Share privately with"} {email}</p>
        <Input readOnly value={link} onFocus={e=>e.target.select()} aria-label="Link" />
        <Button variant="outline" onClick={async()=>{await navigator.clipboard.writeText(link);toast.success(de?"Kopiert":"Copied")}}>{de ? "Link kopieren" : "Copy link"}</Button>
      </div>}
      {list.map(row=><div key={row.email} className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="break-all">{row.email} · {de ? "bis" : "until"} {formatDate(row.expires)}</span>
        <Button variant="outline" size="sm" onClick={async()=>{await revokeInvite(row.email);setLink("");setList(await activeInvites())}}>{de ? "Widerrufen" : "Revoke"}</Button>
      </div>)}
    </CardContent>
  </Card>
}
