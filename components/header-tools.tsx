"use client"

import { Check, Monitor, Moon, Sun } from "lucide-react"
import { useTheme } from "next-themes"
import { useI18n } from "@/lib/i18n"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu"

export function HeaderTools() {
  const { theme, setTheme } = useTheme()
  const { t } = useI18n()
  return <DropdownMenu>
    <DropdownMenuTrigger asChild>
      <Button className="ml-auto max-md:size-11" variant="ghost" size="icon" aria-label={t("Theme")} title={t("Theme")}>
        <Moon className="hidden dark:block" /><Sun className="dark:hidden" />
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end">
      {([["system","System",Monitor],["light","Light",Sun],["dark","Dark",Moon]] as const).map(([id,label,Icon])=>
        <DropdownMenuItem key={id} onSelect={()=>setTheme(id)}>
          <Icon />{t(label)}{theme===id && <Check className="ml-auto text-primary" />}
        </DropdownMenuItem>)}
    </DropdownMenuContent>
  </DropdownMenu>
}
