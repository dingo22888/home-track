import { notFound } from "next/navigation"
import { overview } from "@/lib/admin"
import { invitationHistory } from "@/lib/invitations"
import { Administration } from "@/components/administration"

export default async function AdminPage() {
  const [data, links] = await Promise.all([overview(), invitationHistory()])
  if (!data || !links) notFound()
  return <Administration data={data} links={links} />
}
