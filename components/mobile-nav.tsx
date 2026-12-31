"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { ClipboardList, Gauge, LayoutDashboard, Menu, Plus, ChevronRight } from "lucide-react"
import { useSidebar } from "@/components/ui/sidebar"
import { Button } from "./ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { ReadingRound } from "./reading-round"
import { ReadingFormDialog } from "@/components/reading-form-dialog"
import { useHousehold } from "@/lib/household-context"
import { useI18n } from "@/lib/i18n"
import { consumers } from "@/lib/actions"
import type { Consumer } from "@/lib/types"

export function MobileNav() {
  const { activeHousehold, readingSaved } = useHousehold()
  const { language, t } = useI18n()
  const { setOpenMobile } = useSidebar()
  const path = usePathname()
  const de = language === "de"
  const [open, setOpen] = useState(false)
  const [round, setRound] = useState<Consumer[] | null>(null)
  const [selected, setSelected] = useState<Consumer | null>(null)
  const [items, setItems] = useState<Consumer[] | null>(null)
  const [failed, setFailed] = useState(false)
  const id = activeHousehold?.id

  useEffect(() => {
    if (!open || !id) return
    let cancelled = false
    consumers(id, true).then(rows => {
      if (!cancelled) setItems(rows)
    }).catch(() => { if (!cancelled) setFailed(true) })
    return () => { cancelled = true }
  }, [open, id])

  const link = (href: string, label: string, Icon: typeof Gauge) =>
    <Link href={href} aria-current={path === href || path.startsWith(href + "/") ? "page" : undefined}>
      <Icon aria-hidden />{label}
    </Link>

  return <>
    <nav className="mobile-nav fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t bg-card text-muted-foreground lg:hidden"
      aria-label={de ? "Hauptnavigation" : "Main navigation"}>
      {link("/dashboard", de ? "Übersicht" : "Home", LayoutDashboard)}
      {link("/consumers", de ? "Zähler" : "Meters", Gauge)}
      <button type="button" aria-label={t("Add reading")} aria-haspopup="dialog"
        onClick={() => { setItems(null); setFailed(false); setOpen(true) }}>
        <span className="grid size-11 place-items-center rounded-full bg-primary text-primary-foreground"><Plus aria-hidden /></span>
      </button>
      {link("/readings", de ? "Verlauf" : "Readings", ClipboardList)}
      <button type="button" aria-haspopup="dialog"
        className={["/admin", "/analytics", "/settings", "/households"].includes(path) ? "text-primary" : ""}
        onClick={() => setOpenMobile(true)}><Menu aria-hidden />{de ? "Mehr" : "More"}</button>
    </nav>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("Add reading")}</DialogTitle>
          <DialogDescription>{activeHousehold?.name || t("Households")}</DialogDescription>
        </DialogHeader>
        {!id ? <Link className="py-3 text-primary" href="/households" onClick={()=>setOpen(false)}>{t("Households")} →</Link>
          : failed ? <p role="alert">{de ? "Laden fehlgeschlagen. Bitte erneut öffnen." : "Loading failed. Please reopen."}</p>
          : !items ? <p role="status">{de ? "Zähler werden geladen …" : "Loading meters …"}</p>
          : !items.length ? <Link className="py-3 text-primary" href="/consumers" onClick={()=>setOpen(false)}>{t("Add consumer")} →</Link>
          : <>
            <Button onClick={() => {setOpen(false); setRound(items)}}>
              {de ? "Ableserunde" : "Reading round"} <ChevronRight />
            </Button>
            <div className="divide-y">{items.map(item =>
            <button type="button" key={item.id} className="flex min-h-14 w-full items-center gap-3 text-left hover:bg-accent"
              onClick={() => { setOpen(false); setSelected(item) }}>
              <span className="flex-1 font-medium [overflow-wrap:anywhere]">{item.name}</span>
              <span className="text-sm text-muted-foreground">{item.unit}</span>
              <ChevronRight className="size-4 text-primary" />
            </button>)}</div></>}
      </DialogContent>
    </Dialog>
    {round && <ReadingRound meters={round} onClose={changed => { setRound(null); if (changed) readingSaved() }} />}
    {selected && <ReadingFormDialog open onOpenChange={v => { if (!v) setSelected(null) }}
      consumerId={selected.id} consumerName={selected.name} unit={selected.unit} onSuccess={readingSaved} />}
  </>
}
