"use client"

import { useState } from "react"
import { Plus } from "lucide-react"
import type { Consumer } from "@/lib/types"
import { useI18n } from "@/lib/i18n"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu"
import { ReadingFormDialog } from "@/components/reading-form-dialog"

export function QuickReading({ consumers, onSuccess }: { consumers: Consumer[]; onSuccess: () => void }) {
  const { t } = useI18n()
  const [selected, setSelected] = useState<Consumer | null>(null)
  if (!consumers.length) return null
  return <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button className="hidden md:inline-flex"><Plus />{t("Add reading")}</Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-52">
        {consumers.map(c => <DropdownMenuItem key={c.id} onSelect={() => setSelected(c)}>
          <span className="max-w-52 truncate">{c.name}</span>
          <span className="ml-auto pl-2 text-muted-foreground">{c.unit}</span>
        </DropdownMenuItem>)}
      </DropdownMenuContent>
    </DropdownMenu>
    {selected && <ReadingFormDialog open onOpenChange={open=>{if (!open) setSelected(null)}}
      consumerId={selected.id} consumerName={selected.name} unit={selected.unit} onSuccess={onSuccess} />}
  </>
}
