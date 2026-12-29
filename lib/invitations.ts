"use server"

import { createHash, randomBytes } from "node:crypto"
import { sql } from "drizzle-orm"
import { z } from "zod"
import { auth, currentMember } from "./auth"
import { db } from "./db"

const digest = (token: string) => createHash("sha256").update(token).digest("hex")
const identity = z.object({
  token:z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  email:z.string().trim().toLowerCase().pipe(z.email().max(254))
})

async function superadmin() {
  const session = await currentMember()
  const id = session?.id
  return id && id === process.env.NEON_SUPERADMIN_ID ? id : null
}

export async function activeInvites() {
  if (!await superadmin()) return null
  return Array.from(await db.execute<{id:string,label:string,expires:string}>(sql`
    SELECT id,label,expires_at AS expires FROM hometrack.access_links
    WHERE expires_at > now() ORDER BY expires_at DESC`))
}

export async function invite(label: string) {
  const id = await superadmin()
  const parsed = z.string().trim().min(1).max(100).safeParse(label)
  if (!id || !parsed.success) return null
  const token = randomBytes(32).toString("base64url")
  await db.execute(sql`
    INSERT INTO hometrack.access_links(label,digest,invited_by,expires_at)
    VALUES (${parsed.data},${digest(token)},${id},now()+interval '7 days')`)
  return token
}

export async function revokeInvite(key: string) {
  if (!await superadmin()) return false
  await db.execute(sql`DELETE FROM hometrack.access_links WHERE id=${z.uuid().parse(key)}`)
  return true
}

function validLink(token: string) {
  return sql`digest=${digest(token)} AND expires_at>now() AND invited_by=${process.env.NEON_SUPERADMIN_ID}`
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
      DELETE FROM hometrack.access_links WHERE ${validLink(token)} AND pending_email=${email}
      AND EXISTS (SELECT FROM neon_auth."user" WHERE id=${data.user.id} AND lower(email)=${email}
        AND "emailVerified" AND NOT coalesce(banned,false))
      AND NOT EXISTS (SELECT FROM hometrack.profiles WHERE id=${data.user.id})
      RETURNING pending_email
    ) INSERT INTO hometrack.profiles(id,email,display_name)
      SELECT ${data.user.id},pending_email,${name} FROM used RETURNING id`)
  return result.length === 1
}
