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
    WITH valid AS (SELECT p.id,s."createdAt" AS login FROM hometrack.profiles p JOIN neon_auth."user" u ON u.id=p.id
    JOIN neon_auth."session" s ON s."userId"=p.id AND s.id=${data.session.id}
    WHERE s."expiresAt">now() AND p.disabled_at IS NULL
      AND s."createdAt">coalesce(p.sessions_after,'-infinity')
      AND p.id=${data.user.id} AND u."emailVerified" AND NOT coalesce(u.banned,false)
      AND lower(u.email)=lower(p.email)), seen AS (
      UPDATE hometrack.profiles p SET last_login=v.login FROM valid v
      WHERE p.id=v.id AND coalesce(p.last_login,'-infinity')<v.login
    ) SELECT id FROM valid`)
  return rows.length ? data.user : null
})

export async function superadmin() {
  const member = await currentMember()
  return member && member.id === process.env.NEON_SUPERADMIN_ID ? member.id : null
}
