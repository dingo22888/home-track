"use server"

import { createHash, randomBytes } from "node:crypto"
import { sql } from "drizzle-orm"
import { z } from "zod"
import { auth, superadmin } from "./auth"
import { db } from "./db"

const digest = (token: string) => createHash("sha256").update(token).digest("hex")
const identity = z.object({
  token:z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  email:z.string().trim().toLowerCase().pipe(z.email().max(254))
})

export async function invitationHistory() {
  const id = await superadmin()
  if (!id) return null
  return Array.from(await db.execute<{id:string,label:string,stamp:string,status:"open"|"accepted"|"revoked"|"expired"}>(sql`
    SELECT id,label,coalesce(accepted_at,revoked_at,expires_at) AS stamp,
      CASE WHEN accepted_at IS NOT NULL THEN 'accepted' WHEN revoked_at IS NOT NULL THEN 'revoked'
        WHEN expires_at<=now() THEN 'expired' ELSE 'open' END AS status
    FROM hometrack.access_links WHERE invited_by=${id}
    ORDER BY (expires_at>now() AND revoked_at IS NULL AND accepted_at IS NULL) DESC, issued_at DESC NULLS LAST`))
}

export async function invite(label:string, days=7, replace?:string) {
  const id = await superadmin()
  const parsed = z.string().trim().min(1).max(100).safeParse(label)
  if (!id || !parsed.success || ![1,3,7,14,30].includes(days)) return null
  const token = randomBytes(32).toString("base64url")
  const rows = await db.execute(sql`
    WITH previous AS (
      UPDATE hometrack.access_links SET revoked_at=now(),pending_email=NULL,expires_at=least(now(),expires_at)
      WHERE id=${replace === undefined ? null : z.uuid().parse(replace)} AND invited_by=${id}
        AND accepted_at IS NULL AND revoked_at IS NULL RETURNING label
    ) INSERT INTO hometrack.access_links(label,digest,invited_by,expires_at)
      SELECT coalesce((SELECT label FROM previous),${parsed.data}),${digest(token)},${id},now()+make_interval(days=>${days}::int)
      WHERE ${replace === undefined} OR EXISTS(SELECT FROM previous) RETURNING id`)
  return rows.length ? token : null
}

export async function revokeInvite(key:string) {
  const id = await superadmin()
  if (!id) return false
  const rows = await db.execute(sql`
    UPDATE hometrack.access_links SET revoked_at=now(),pending_email=NULL,expires_at=now()
    WHERE id=${z.uuid().parse(key)} AND invited_by=${id}
      AND expires_at>now() AND accepted_at IS NULL AND revoked_at IS NULL RETURNING id`)
  return rows.length===1
}

function validLink(token: string) {
  return sql`digest=${digest(token)} AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at>now() AND invited_by=${process.env.NEON_SUPERADMIN_ID}`
}

// Public sign-up is disabled in Neon. Pre-provision only after checking a
// single-use link. No profile or household access is granted at this point.
export async function prepareInvite(input: unknown) {
  const parsed = identity.safeParse(input)
  if (!parsed.success || !process.env.NEON_SUPERADMIN_ID) return false
  const {token,email} = parsed.data
  const rows = await db.execute(sql`
    WITH authorized AS (
      UPDATE hometrack.access_links SET sends=sends+1, sent_at=now(), pending_email=${email}
      WHERE ${validLink(token)} AND sends<5 AND (sent_at IS NULL OR sent_at<now()-interval '60 seconds')
      AND NOT EXISTS (SELECT FROM hometrack.profiles WHERE lower(email)=${email})
      RETURNING pending_email
    ), provision AS (
      INSERT INTO neon_auth."user"(id,name,email,"emailVerified","createdAt","updatedAt")
      SELECT gen_random_uuid(),'HomeTrack',pending_email,false,now(),now() FROM authorized
      ON CONFLICT(email) DO NOTHING
    ) SELECT pending_email FROM authorized`)
  return rows.length === 1
}

export async function acceptInvite(input: unknown) {
  const parsed = identity.extend({ name:z.string().trim().min(1).max(100) }).safeParse(input)
  if (!parsed.success || !process.env.NEON_SUPERADMIN_ID) return false
  const { token, email, name } = parsed.data
  const { data } = await auth.getSession()
  if (!data?.user.emailVerified || data.user.email.toLowerCase() !== email) return false
  // Recheck identity, expiry and revocation atomically when consuming the link.
  const result = await db.execute(sql`
    WITH used AS (
      UPDATE hometrack.access_links SET accepted_at=now(),pending_email=NULL,expires_at=now() WHERE ${validLink(token)} AND pending_email=${email}
      AND EXISTS (SELECT FROM neon_auth."user" WHERE id=${data.user.id} AND lower(email)=${email}
        AND "emailVerified" AND NOT coalesce(banned,false))
      AND NOT EXISTS (SELECT FROM hometrack.profiles WHERE id=${data.user.id})
      RETURNING sent_at
    ) INSERT INTO hometrack.profiles(id,email,display_name,sessions_after)
      SELECT ${data.user.id},${email},${name},sent_at FROM used RETURNING id`)
  return result.length === 1
}
