"use client"

import { useState } from "react"
import { useI18n } from "@/lib/i18n"
import { acceptInvite } from "@/lib/invitations"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card,CardHeader,CardTitle,CardDescription,CardContent } from "@/components/ui/card"

export default function InvitePage() {
  const { language } = useI18n()
  const de = language==="de"
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState(false)
  return <main className="flex min-h-screen items-center justify-center p-4">
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>HomeTrack</CardTitle>
        <CardDescription>{de ? "Nimm deine Einladung mit der eingeladenen E-Mail-Adresse an. Danach kannst du deinen eigenen Haushalt anlegen." : "Use your invited email address to join and set up your own household."}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={async e=>{
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const email = String(data.get("email")).trim().toLowerCase()
          const password = String(data.get("password"))
          setBusy(true)
          try {
            const ok = await acceptInvite({email,password,name:data.get("name"),token:location.hash.slice(1)})
            if (!ok) {setError(true);return}
            history.replaceState(null,"","/invite")
            const result = await authClient.signIn.email({email,password})
            location.replace(result.error ? "/auth/login" : "/households")
          } finally {setBusy(false)}
        }}>
          <label className="block">Name<Input name="name" required maxLength={100} autoComplete="name" /></label>
          <label className="block">E-Mail<Input name="email" type="email" required autoComplete="email" /></label>
          <label className="block">{de?"Passwort (mindestens 8 Zeichen)":"Password (8 characters minimum)"}<Input type="password" name="password" required minLength={8} maxLength={128} autoComplete="new-password" /></label>
          {error && <p role="alert" className="text-sm text-destructive">{de?"Prüfe deine E-Mail-Adresse. Der Link könnte abgelaufen oder bereits verwendet sein.":"Check the email address. This link may have expired or already been used."}</p>}
          <Button className="w-full" disabled={busy}>{de?"Einladung annehmen":"Accept invitation"}</Button>
        </form>
      </CardContent>
    </Card>
  </main>
}
