"use client"

import { Brand } from "@/components/brand"

import { useState } from "react"
import { useI18n } from "@/lib/i18n"
import { acceptInvite, prepareInvite } from "@/lib/invitations"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card,CardHeader,CardTitle,CardDescription,CardContent } from "@/components/ui/card"

export default function InvitePage() {
  const { language } = useI18n()
  const de = language==="de"
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState(false)
  const [sent,setSent] = useState("")
  return <main className="flex min-h-dvh items-center justify-center p-4">
    <Card className="w-full max-w-sm">
      <CardHeader>
        <div className="mb-3"><Brand /></div>
        <CardTitle>{de ? "Willkommen bei HomeTrack" : "Welcome to HomeTrack"}</CardTitle>
        <CardDescription>{sent
          ? de ? "Gib den Code aus der E-Mail ein und wähle dein Passwort." : "Enter your email code and choose a password."
          : de ? "Wähle deine E-Mail-Adresse für deinen eigenen Haushalt. Wir schicken dir einen Bestätigungscode." : "Choose the email for your private household. We'll send you a verification code."}</CardDescription>
      </CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={async e=>{
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const email = String(data.get("email")).trim().toLowerCase()
          const password = String(data.get("password"))
          const token = location.hash.slice(1)
          setBusy(true)
          setError(false)
          try {
            if (!sent) {
              if (await prepareInvite({token,email}) && !(await authClient.emailOtp.requestPasswordReset({email})).error) setSent(email)
              else setError(true)
              return
            }
            const otp = String(data.get("otp")).trim()
            const name = String(data.get("name")).trim()
            if (!name || (await authClient.emailOtp.resetPassword({email:sent,otp,password})).error) {setError(true);return}
            if ((await authClient.signIn.email({email:sent,password})).error) {setError(true);return}
            if ((await authClient.updateUser({name})).error || !await acceptInvite({email:sent,name,token})) {
              await authClient.signOut()
              setError(true)
              return
            }
            history.replaceState(null,"","/invite")
            location.replace("/households")
          } catch {setError(true)} finally {setBusy(false)}
        }}>
          <label className="grid gap-2 text-sm font-medium">E-Mail<Input name="email" type="email" required readOnly={!!sent} autoComplete="email" /></label>
          {sent && <>
            <label className="grid gap-2 text-sm font-medium">{de?"Bestätigungscode":"Verification code"}<Input inputMode="numeric" name="otp" required pattern="[0-9]{6}" autoComplete="one-time-code" /></label>
            <label className="grid gap-2 text-sm font-medium">Name<Input name="name" required maxLength={100} autoComplete="name" /></label>
            <label className="grid gap-2 text-sm font-medium">{de?"Passwort (mindestens 8 Zeichen)":"Password (8 characters minimum)"}<Input type="password" name="password" required minLength={8} maxLength={128} autoComplete="new-password" /></label>
          </>}
          {error && <p role="alert" className="text-sm text-destructive">{de?"Prüfe Link, Adresse und Code. Warte vor einer neuen Code-Anfrage mindestens eine Minute.":"Check the link, address and code. Wait at least a minute before requesting another code."}</p>}
          <Button className="w-full" disabled={busy}>{sent ? de?"Einladung annehmen":"Accept invitation" : de?"Code anfordern":"Send code"}</Button>
          {sent && <Button variant="link" type="button" disabled={busy} onClick={()=>{setSent("");setError(false)}}>{de?"Adresse ändern oder neuen Code anfordern":"Change email or request a new code"}</Button>}
        </form>
      </CardContent>
    </Card>
  </main>
}
