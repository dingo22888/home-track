"use client"

import { syncProfile } from "@/lib/actions"
import { Invitations } from "@/components/invitations"
import { McpSettings } from "@/components/mcp-settings"
import { useEffect, useState } from "react"
import { useRouter } from "next/navigation"
import { useTheme } from "next-themes"
import { authClient } from "@/lib/auth-client"
import { PageHeader } from "@/components/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { Skeleton } from "@/components/ui/skeleton"
import { toast } from "sonner"
import { useI18n } from "@/lib/i18n"

export default function SettingsPage() {
  const { t } = useI18n()
  const [displayName, setDisplayName] = useState("")
  const [email, setEmail] = useState("")
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { theme, setTheme } = useTheme()
  const router = useRouter()

  useEffect(() => {
    authClient.getSession().then(({ data }) => {
      const user = data?.user
      if (user) {
        setEmail(user.email || "")
        setDisplayName(user.name || "")
      }
      setLoading(false)
    })
  }, [])

  async function handleUpdateProfile(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)

    const { error: authError } = await authClient.updateUser({
      name: displayName.trim(),
    })

    if (authError) {
      toast.error(authError.message)
      setSaving(false)
      return
    }

    await syncProfile()
    toast.success(t("Profile updated"))
    setSaving(false)
  }

  async function handleSignOut() {
    await authClient.signOut()
    router.push("/auth/login")
    router.refresh()
  }

  if (loading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-64" />
      </div>
    )
  }

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title={t("Settings")} description={t("Manage your account")} />

      <Card>
        <form className="flex flex-col gap-5" onSubmit={handleUpdateProfile}>
          <CardHeader>
            <CardTitle>{t("Profile")}</CardTitle>
            <CardDescription>{t("Update your personal information.")}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="settings-email">{t("Email")}</Label>
              <Input id="settings-email" value={email} readOnly className="bg-muted text-muted-foreground" />
              <p className="text-xs text-muted-foreground">
                {t("Email cannot be changed here.")}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="settings-display-name">{t("Display name")}</Label>
              <Input
                id="settings-display-name" required maxLength={100}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t("Your display name")}
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button type="submit" disabled={saving || !displayName.trim()}>
              {saving ? t("Saving...") : t("Save changes")}
            </Button>
          </CardFooter>
        </form>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("Appearance")}</CardTitle>
          <CardDescription>{t("Customize the look of the app.")}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2">
            <Label htmlFor="theme-select">{t("Theme")}</Label>
            <Select value={theme} onValueChange={setTheme}>
              <SelectTrigger id="theme-select" className="w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="system">{t("System")}</SelectItem>
                <SelectItem value="light">{t("Light")}</SelectItem>
                <SelectItem value="dark">{t("Dark")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <McpSettings />
      <Invitations />
      <Card>
        <CardHeader>
          <CardTitle>{t("Account")}</CardTitle>
          <CardDescription>{t("Manage your session.")}</CardDescription>
        </CardHeader>
        <CardContent>
          <Separator className="mb-4" />
          <Button variant="destructive" onClick={handleSignOut}>
            {t("Sign out")}
          </Button>
        </CardContent>
      </Card>
    </div>
  )
}
