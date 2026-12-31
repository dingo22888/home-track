"use client"

import { Brand } from "@/components/brand"
import Link from "next/link"
import { usePathname } from "next/navigation"
import {
  LayoutDashboard,
  Home,
  Gauge,
  ClipboardList,
  Settings, ShieldCheck, ChartNoAxesCombined,
} from "lucide-react"
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
  SidebarFooter,
  useSidebar,
} from "@/components/ui/sidebar"
import { HouseholdSwitcher } from "@/components/household-switcher"
import { UserNav } from "@/components/user-nav"
import { useI18n } from "@/lib/i18n"

const navItems = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Analytics", href: "/analytics", icon: ChartNoAxesCombined },
  { title: "Households", href: "/households", icon: Home },
  { title: "Consumers", href: "/consumers", icon: Gauge },
  { title: "Readings", href: "/readings", icon: ClipboardList },
  { title: "Settings", href: "/settings", icon: Settings },
]

export function AppSidebar({admin}: {admin:boolean}) {
  const { setOpenMobile } = useSidebar()
  const pathname = usePathname()
  const { t,language } = useI18n()

  return (
    <Sidebar>
      <SidebarHeader className="h-16 shrink-0 justify-center border-b border-sidebar-border px-5 py-0">
        <Link
          href="/dashboard" onClick={()=>setOpenMobile(false)}
          className="text-lg font-bold tracking-tight text-sidebar-foreground"
        >
          <Brand />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>{t("Household")}</SidebarGroupLabel>
          <SidebarGroupContent className="px-2">
            <HouseholdSwitcher />
          </SidebarGroupContent>
        </SidebarGroup>
        <SidebarGroup>
          <SidebarGroupLabel>{t("Navigation")}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {[...navItems, ...(admin ? [{title:language==="de"?"Systemverwaltung":"Administration",href:"/admin",icon:ShieldCheck}] : [])].map((item) => (
                <SidebarMenuItem key={item.href}>
                  <SidebarMenuButton className="h-10 gap-3 px-3"
                    asChild
                    isActive={pathname === item.href || pathname.startsWith(item.href + "/")}
                  >
                    <Link href={item.href} onClick={()=>setOpenMobile(false)} aria-current={pathname === item.href ? "page" : undefined}>
                      <item.icon className="h-4 w-4" />
                      <span>{t(item.title)}</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-3">
        <UserNav />
      </SidebarFooter>
    </Sidebar>
  )
}
