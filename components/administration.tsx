"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { toast } from "sonner"
import { Users, House, Gauge, ClipboardList, Mail, ShieldCheck } from "lucide-react"
import { manageAccount, type overview } from "@/lib/admin"
import type { invitationHistory } from "@/lib/invitations"
import { useI18n } from "@/lib/i18n"
import { PageHeader } from "./page-header"
import { Invitations } from "./invitations"
import { Button } from "./ui/button"
import { Card, CardContent } from "./ui/card"
import { Tabs,TabsList,TabsTrigger,TabsContent } from "./ui/tabs"

type Snapshot = NonNullable<Awaited<ReturnType<typeof overview>>>
type User = Snapshot["users"][number]
type Action = Parameters<typeof manageAccount>[1]

export function Administration({data,links}:{
  data:Snapshot,links:NonNullable<Awaited<ReturnType<typeof invitationHistory>>>
}) {
  const {language,formatDateTime,formatDate,t} = useI18n()
  const de = language==="de"
  const router = useRouter()
  const [busy,start] = useTransition()
  const [order,setOrder] = useState("name")
  const labels = de ? {disable:"Deaktivieren",enable:"Reaktivieren",revoke:"Alle abmelden",remove:"Profil löschen"}
    : {disable:"Disable",enable:"Reactivate",revoke:"Sign out everywhere",remove:"Delete profile"}
  const metrics = [
    {label:de?"Konten":"Accounts",value:data.users.length,Icon:Users},
    {label:t("Households"),value:data.counts.homes,Icon:House},
    {label:de?"Zähler":"Meters",value:data.counts.meters,Icon:Gauge},
    {label:t("Readings"),value:data.counts.readings,Icon:ClipboardList},
    {label:de?"Offene Einladungen":"Open invitations",value:links.filter(l=>l.status==="open").length,Icon:Mail}
  ]
  function change(user:User,action:Action) {
    const note = action==="remove"
      ? de?"Das HomeTrack-Profil wird endgültig gelöscht. Das Neon-Auth-Konto bleibt bestehen.":"Permanently deletes the HomeTrack profile. The Neon Auth identity remains."
      : action==="enable" ? (de?"Eine neue Anmeldung ist erforderlich.":"A fresh login is required.")
      : de?"Alle HomeTrack-Sitzungen und MCP-Verbindungen verlieren ihren Zugriff.":"All HomeTrack sessions and MCP connections will lose access."
    if (!confirm(user.email+" · "+labels[action]+"?\n\n"+note)) return
    start(async()=>{
      const ok = await manageAccount(user.id,action).catch(()=>false)
      if (ok) toast.success(de?"Änderung gespeichert":"Changes saved")
      else toast.error(de?"Änderung nicht möglich":"Change failed")
      router.refresh()
    })
  }
  const users = [...data.users].sort((a,b)=>order==="name"
    ? (a.name||a.email).localeCompare(b.name||b.email,language)
    : Date.parse((order==="login"?b.login:b.joined)||"1970-01-01")-Date.parse((order==="login"?a.login:a.joined)||"1970-01-01"))
  return <div className="grid min-w-0 grid-cols-1 gap-6">
    <PageHeader title={de?"Systemverwaltung":"Administration"}
      description={de?"Gesamtzahlen für HomeTrack. Inhalte anderer Haushalte bleiben privat.":"HomeTrack totals. Other households’ records stay private."}
      actions={<span className="flex items-center gap-2 text-sm text-primary"><ShieldCheck size={18}/>Superadmin</span>}/>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
      {metrics.map(({label,value,Icon})=><div key={label} className="rounded-xl border bg-card p-4 last:col-span-2 md:last:col-span-1">
        <div className="flex items-center justify-between gap-1"><strong className="text-xl tabular-nums">{value.toLocaleString(language)}</strong><Icon className="size-5 text-primary"/></div>
        <p className="mt-1 text-sm text-muted-foreground">{label}</p>
      </div>)}
    </div>
    <Tabs defaultValue="links" className="gap-4">
      <TabsList className="h-12 w-full sm:max-w-sm">
        <TabsTrigger value="links">{de?"Einladungen":"Invitations"}</TabsTrigger>
        <TabsTrigger value="users">{de?"Benutzer":"Users"}</TabsTrigger>
      </TabsList>
      <TabsContent value="links" forceMount className="data-[state=inactive]:hidden"><Invitations list={links}/></TabsContent>
      <TabsContent value="users">
        <Card><CardContent className="grid min-w-0 grid-cols-1 gap-4">
          <label className="flex flex-wrap items-center gap-3 text-sm">{de?"Sortieren nach":"Sort by"}
            <select className="h-11 rounded-lg border bg-background px-3" value={order} onChange={e=>setOrder(e.target.value)}>
              <option value="name">Name</option>
              <option value="joined">{de?"Registrierung":"Registration"}</option>
              <option value="login">{de?"Letzte Anmeldung":"Last login"}</option>
            </select>
          </label>
          {users.map(user=><div className="flex min-w-0 flex-wrap items-center justify-between gap-4 border-t pt-4 text-sm" key={user.id}>
            <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
              <strong>{user.name || user.email}</strong>
              <span className="ml-2 rounded-md bg-muted px-2 py-1 text-xs">{user.self?"Superadmin":user.disabled?(de?"Deaktiviert":"Disabled"):(de?"Aktiv":"Active")}</span>
              <p>{user.email}</p>
              <p className="text-muted-foreground">{de?"Registriert am ":"Joined "}{formatDate(user.joined)} · {de?"Letzte Anmeldung ":"Last login "}{user.login?formatDateTime(user.login):"–"}</p>
            </div>
            {!user.self && <div className="flex flex-wrap gap-2">
              {(user.disabled ? (user.removable?["enable","remove"]:["enable"]) : ["revoke","disable"] as string[]).map(key=>{
                const action = key as Action
                return <Button className="min-h-11" key={action} disabled={busy} variant={action==="remove"?"destructive":"outline"} onClick={()=>change(user,action)}>{labels[action]}</Button>
              })}
            </div>}
          </div>)}
          <p className="text-sm text-muted-foreground">{de?"Nur deaktivierte Profile ohne Haushalte und eigene Einträge lassen sich löschen. Die Systemrolle ist fest vergeben.":"Only disabled profiles without households or contributions can be deleted. The system role is fixed."}</p>
        </CardContent></Card>
      </TabsContent>
    </Tabs>
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
      <span>{de?"Datenbank erreichbar · Stand ":"Database reachable · Checked "}{formatDateTime(data.checked)}</span>
      <Button variant="outline" disabled={busy} onClick={()=>start(()=>router.refresh())}>{de?"Aktualisieren":"Refresh"}</Button>
    </div>
  </div>
}
