import { MobileNav } from "@/components/mobile-nav"
import { HeaderTools } from "@/components/header-tools"
import { Brand } from "@/components/brand"
import { currentMember } from "@/lib/auth"
import { redirect } from "next/navigation"
import { SidebarProvider, SidebarTrigger, SidebarInset } from "@/components/ui/sidebar"
import { AppSidebar } from "@/components/app-sidebar"
import { HouseholdProvider } from "@/lib/household-context"

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  if (!await currentMember()) redirect("/auth/login")
  return (
    <HouseholdProvider>
      <SidebarProvider>
        <AppSidebar />
        <SidebarInset className="min-w-0 peer-data-[state=collapsed]:[&_.mobile-brand]:inline-flex">
          <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-4 border-b bg-background/95 px-4 backdrop-blur-md lg:px-8">
            <SidebarTrigger className="-ml-1 hidden size-9 md:inline-flex" />
            <span className="mobile-brand md:hidden"><Brand /></span>
            <HeaderTools />
          </header>
          <div className="mx-auto w-full max-w-[1600px] min-w-0 flex-1 mobile-body p-4 pb-10 lg:p-8">{children}</div>
        </SidebarInset>
        <MobileNav />
      </SidebarProvider>
    </HouseholdProvider>
  )
}
