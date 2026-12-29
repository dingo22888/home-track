import { redirect } from "next/navigation"
import { sql } from "drizzle-orm"
import { z } from "zod"
import { db } from "@/lib/db"
import { currentMember } from "@/lib/auth"
import { authorization, callback, digest, secret } from "@/lib/mcp/oauth"
import { origin } from "@/lib/site"
import LoginForm from "@/components/login-form"
import { Brand } from "@/components/brand"
import { Button } from "@/components/ui/button"

export const metadata = { title:"ChatGPT verbinden", referrer:"no-referrer" as const }

export default async function Consent({searchParams}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}) {
  if (process.env.VERCEL_ENV === "preview") return <p>Nur auf der HomeTrack-Hauptdomain verfügbar.</p>
  const request = authorization.safeParse(await searchParams)
  if (!request.success) return <main className="p-8">Ungültige Anfrage. Starte die Verbindung erneut in ChatGPT.</main>
  const user = await currentMember()
  if (!user) return <LoginForm resume />
  const id = user.id
  const params = request.data
  const allowImport = params.scope.split(" ").includes("readings:import")
  const choices = await db.execute<{id:string; name:string}>(sql`
    SELECT m.id,h.name FROM hometrack.memberships m JOIN hometrack.households h ON h.id=m.household_id
    WHERE m.user_id=${id} ORDER BY h.name`)

  async function decide(form: FormData) {
    "use server"
    if ((await currentMember())?.id !== id) redirect("/settings")
    const url = new URL(callback)
    url.searchParams.set("state",params.state)
    url.searchParams.set("iss",origin)
    if (form.get("decision") !== "allow") {
      url.searchParams.set("error","access_denied")
      redirect(url.toString())
    }
    const membership = z.uuid().parse(form.get("membership"))
    const write = allowImport && form.get("import") === "yes"
    await db.execute(sql`DELETE FROM hometrack.mcp_connections WHERE expires_at<=now()`)
    const code = secret()
    const rows = await db.execute(sql`
      INSERT INTO hometrack.mcp_connections (user_id,membership_id,client_id,resource,can_import,code_hash,challenge)
      SELECT user_id,id,${params.client_id},${params.resource},${write},${digest(code)},${params.code_challenge}
      FROM hometrack.memberships WHERE user_id=${id} AND id=${membership} RETURNING id`)
    if (!rows.length) redirect("/settings")
    url.searchParams.set("code",code)
    redirect(url.toString())
  }

  return <main className="mx-auto grid min-h-dvh max-w-md content-center gap-5 p-5">
    <Brand />
    <h1 className="text-2xl font-semibold">ChatGPT verbinden</h1>
    <p className="break-all text-sm text-muted-foreground">{user.email}</p>
    {!choices.length ? <a href="/households">Bitte zuerst einen Haushalt anlegen.</a> :
      <form className="grid gap-5 rounded-xl border bg-card p-5" action={decide}>
        <label className="grid gap-2 font-medium">Haushalt
          <select className="min-h-11 rounded-md border bg-background px-2" name="membership" required>
            {choices.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <p>ChatGPT darf den Namen dieses Haushalts, seine Zähler und deren Messwerte lesen. Adressen und Notizen bleiben privat.</p>
        {allowImport && <label className="flex items-start gap-3">
          <input type="checkbox" className="mt-1 size-5 shrink-0" name="import" value="yes" />
          <span>Auch neue Ablesungen importieren. Bestehende Werte können weder geändert noch gelöscht werden.</span>
        </label>}
        <p className="text-sm text-muted-foreground">Nur erlauben, wenn du die Verbindung selbst gestartet hast. Die Freigabe gilt bis zu 30 Tage. Du kannst sie in den Einstellungen widerrufen.</p>
        <Button type="submit" name="decision" value="allow">Verbindung erlauben</Button>
        <Button variant="outline" type="submit" name="decision" value="deny">Abbrechen</Button>
      </form>}
  </main>
}
