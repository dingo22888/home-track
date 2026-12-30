"use client"

import { Brand } from "@/components/brand"

import { useState } from "react"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from "@/components/ui/card"
import { useI18n } from "@/lib/i18n"

type Mode = "password" | "code" | "reset"

export default function LoginForm({ home = false, resume = false, accessRequired = false }: { home?: boolean; resume?: boolean; accessRequired?: boolean }) {
  const { t,language } = useI18n()
  const de = language === "de"
  const [mode,setMode] = useState<Mode>("code")
  const [sent,setSent] = useState(false)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState(false)
  const [email,setEmail] = useState("")
  const reset = mode === "reset"
  const request = mode !== "password" && !sent
  const label = request ? (de ? "Code anfordern" : "Send code") :
    reset ? (de ? "Passwort setzen und anmelden" : "Set password and sign in") : t("Sign in")
  function change(next:Mode) {
    setMode(next)
    setSent(false)
    setError(false)
  }

  async function submit(e:React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const address = email.trim().toLowerCase()
    const otp = String(form.get("otp") ?? "").trim()
    const password = String(form.get("password") ?? "")
    setBusy(true)
    setError(false)
    try {
      if (request) {
        const result = reset
          ? await authClient.emailOtp.requestPasswordReset({email:address})
          : await authClient.emailOtp.sendVerificationOtp({email:address,type:"sign-in"})
        if (result.error) setError(true)
        else setSent(true)
        return
      }
      if (reset && (await authClient.emailOtp.resetPassword({email:address,otp,password})).error) {
        setError(true)
        return
      }
      const result = mode === "code"
        ? await authClient.signIn.emailOtp({email:address,otp})
        : await authClient.signIn.email({email:address,password})
      if (result.error) setError(true)
      else if (resume) location.reload()
      else location.replace("/dashboard")
    } catch {setError(true)} finally {setBusy(false)}
  }

  return <main className="flex min-h-dvh items-center justify-center p-4">
    <Card className="w-full max-w-sm">
      <CardHeader className="text-center">
        <h1><Brand /></h1>
        {accessRequired && !sent && <p className="text-sm">{de?"Bitte melde dich mit einem aktiven HomeTrack-Konto an. Falls der Zugang gesperrt bleibt, wende dich an den Administrator.":"Sign in with an active HomeTrack account. If access remains blocked, contact your administrator."}</p>}
        {home && !sent && mode === "code" && <p className="text-pretty font-medium">
          {de ? "Zählerstände erfassen und den Verbrauch von Strom, Gas und Wasser vergleichen." : "Record meter readings and compare electricity, gas and water usage."}
        </p>}
        <CardDescription>{sent
          ? de ? "Gib den sechsstelligen Code aus deiner E-Mail ein." : "Enter the six-digit code from your email."
          : reset ? de ? "Wir senden dir einen Code, mit dem du ein neues Passwort festlegen kannst." : "We'll email you a code to set a new password."
          : mode === "code" ? de ? "Melde dich mit einem einmaligen E-Mail-Code an." : "Sign in with a one-time email code."
          : de ? "Nach der Umstellung musst du dein Passwort einmal neu setzen." : "Set a new password once after the migration."}</CardDescription>
      </CardHeader>
      <form onSubmit={submit}>
        <CardContent className="flex flex-col gap-4">
          <div className="grid gap-2">
            <Label htmlFor="email">{t("Email")}</Label>
            <Input id="email" type="email" value={email} onChange={e=>setEmail(e.target.value)}
              placeholder="name@example.com" autoComplete="email" required readOnly={sent} />
          </div>
          {sent && <div className="grid gap-2">
            <Label htmlFor="otp">{de?"Bestätigungscode":"Verification code"}</Label>
            <Input id="otp" name="otp" pattern="[0-9]{6}" inputMode="numeric" autoComplete="one-time-code" required />
          </div>}
          {!request && mode!=="code" && <div className="grid gap-2">
            <Label htmlFor="password">{reset ? de?"Neues Passwort (mind. 8 Zeichen)":"New password (min. 8 characters)" : t("Password")}</Label>
            <Input id="password" name="password" type="password" autoComplete={reset?"new-password":"current-password"}
              minLength={8} maxLength={128} required />
          </div>}
          {error && <p role="alert" className="text-sm text-destructive">{de?"Anmeldung fehlgeschlagen. Prüfe deine Eingaben oder fordere einen neuen Code an.":"Sign-in failed. Check your details or request another code."}</p>}
        </CardContent>
        <CardFooter className="flex flex-col gap-2 pt-5">
          <Button type="submit" className="w-full" disabled={busy}>{busy?"…":label}</Button>
          {sent && <Button disabled={busy} type="button" variant="link" onClick={()=>change(mode)}>{de?"Adresse ändern oder Code neu anfordern":"Change email or request a new code"}</Button>}
          <Button disabled={busy} type="button" variant="outline" className="w-full" onClick={()=>change(mode==="code"?"password":"code")}>
            {mode==="code" ? de?"Mit Passwort anmelden":"Sign in with password" : de?"Mit E-Mail-Code anmelden":"Sign in with email code"}
          </Button>
          {!reset && <Button type="button" variant="link" disabled={busy} onClick={()=>change("reset")}>{de?"Passwort festlegen oder zurücksetzen":"Set or reset password"}</Button>}
        </CardFooter>
      </form>
    </Card>
  </main>
}
