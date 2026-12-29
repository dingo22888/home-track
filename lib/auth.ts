import "server-only"
import { createNeonAuth } from "@neon/auth/next/server"
import { sql } from "drizzle-orm"
import { cache } from "react"
import { db } from "./db"

export const auth = createNeonAuth({
  baseUrl: process.env.NEON_AUTH_BASE_URL!,
  cookies: { secret: process.env.NEON_BETTER_AUTH_SECRET!, sessionDataTtl: 30 },
})

// A managed identity alone is insufficient. Only migrated accounts and
// completed invitations have an application profile.
export const currentMember = cache(async () => {
  const { data } = await auth.getSession()
  if (!data?.user.emailVerified) return null
  const rows = await db.execute(sql`
    SELECT p.id FROM hometrack.profiles p JOIN neon_auth."user" u ON u.id=p.id
    WHERE p.id=${data.user.id} AND u."emailVerified" AND NOT coalesce(u.banned,false)
      AND lower(u.email)=lower(p.email)`)
  return rows.length ? data.user : null
})
