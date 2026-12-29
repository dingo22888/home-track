"use client"

import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { Check, Languages, LogOut, User } from "lucide-react"
import { useI18n, type Language } from "@/lib/i18n"
import { useSidebar } from "@/components/ui/sidebar"
import { authClient } from "@/lib/auth-client"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"

export function UserNav() {
  const [email, setEmail] = useState<string | null>(null)
  const [displayName, setDisplayName] = useState<string | null>(null)
  const { setOpenMobile } = useSidebar()
  const router = useRouter()
  const { language, setLanguage, t } = useI18n()

  useEffect(() => {
    authClient.getSession().then(({ data }) => {
      const user = data?.user
      if (user) {
        setEmail(user.email || null)
        setDisplayName(user.name || null)
      }
    })
  }, [])

  async function handleSignOut() {
    await authClient.signOut()
    router.push("/auth/login")
    router.refresh()
  }

  const initials = displayName
    ? displayName
        .split(" ")
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2)
    : email
      ? email[0].toUpperCase()
      : "?"

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="w-full justify-start gap-2 px-2">
          <Avatar className="h-7 w-7">
            <AvatarFallback className="bg-accent text-xs font-semibold text-primary">{initials}</AvatarFallback>
          </Avatar>
          <span className="truncate text-sm">
            {displayName || email || t("User")}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>
          <p className="text-sm font-medium">{displayName || t("User")}</p>
          {email && (
            <p className="break-all text-xs text-muted-foreground">{email}</p>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => {setOpenMobile(false); router.push("/settings")}}>
          <User className="mr-2 h-4 w-4" />
          {t("Settings")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel className="flex items-center gap-2 text-xs text-muted-foreground">
          <Languages className="h-4 w-4" />
          {t("Language")}
        </DropdownMenuLabel>
        {(["de", "en"] as Language[]).map((value) => (
          <DropdownMenuItem key={value} onSelect={() => setLanguage(value)}>
            <span className="mr-2 w-4">{language === value && <Check className="h-4 w-4" />}</span>
            {value === "de" ? t("German") : t("English")}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleSignOut}>
          <LogOut className="mr-2 h-4 w-4" />
          {t("Sign out")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
