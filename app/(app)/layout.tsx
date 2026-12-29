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
        <SidebarInset className="min-w-0">
          <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center gap-4 border-b bg-background/95 px-4 backdrop-blur-md lg:px-8">
            <SidebarTrigger className="-ml-1 size-9" />
            <span className="md:hidden"><Brand /></span>
          </header>
          <div className="mx-auto w-full max-w-[1600px] min-w-0 flex-1 p-4 pb-10 lg:p-8">{children}</div>
        </SidebarInset>
      </SidebarProvider>
    </HouseholdProvider>
  )
}
