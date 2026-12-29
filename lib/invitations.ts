"use server"

import { createHash, randomBytes } from "node:crypto"
import { headers } from "next/headers"
import { hashPassword } from "better-auth/crypto"
import { sql } from "drizzle-orm"
import { z } from "zod"
import { auth } from "./auth"
import { db } from "./db"

const digest = (token: string) => createHash("sha256").update(token).digest("hex")
const emailAddress = z.string().trim().toLowerCase().pipe(z.email().max(254))

async function superadmin() {
  const session = await auth.api.getSession({ headers: await headers() })
  const id = session?.user.id
  return id && id === process.env.NEON_SUPERADMIN_ID ? id : null
}

export async function activeInvites() {
  if (!await superadmin()) return null
  return Array.from(await db.execute<{email:string,expires:string}>(sql`
    SELECT email,expires_at AS expires FROM hometrack.invitations
    WHERE expires_at > now() ORDER BY expires_at DESC`))
}

export async function invite(address: string) {
  const id = await superadmin()
  const parsed = emailAddress.safeParse(address)
  if (!id || !parsed.success) return null
  const email = parsed.data
  const token = randomBytes(32).toString("base64url")
  const rows = await db.execute(sql`
    INSERT INTO hometrack.invitations(email,digest,invited_by,expires_at)
    SELECT ${email},${digest(token)},${id},now()+interval '7 days'
    WHERE NOT EXISTS (SELECT FROM hometrack."user" WHERE lower(email)=${email})
    ON CONFLICT(email) DO UPDATE SET digest=excluded.digest,invited_by=excluded.invited_by,
    expires_at=excluded.expires_at RETURNING email`)
  return rows.length ? token : null
}

export async function revokeInvite(email: string) {
  if (!await superadmin()) return false
  await db.execute(sql`DELETE FROM hometrack.invitations WHERE email=${emailAddress.parse(email)}`)
  return true
}

export async function acceptInvite(input: unknown) {
  const parsed = z.object({
    token:z.string().regex(/^[A-Za-z0-9_-]{43}$/), email:emailAddress,
    name:z.string().trim().min(1).max(100), password:z.string().min(8).max(128)
  }).safeParse(input)
  if (!parsed.success || !process.env.NEON_SUPERADMIN_ID) return false
  const {token,email,name,password} = parsed.data
  const valid = sql`digest=${digest(token)} AND email=${email} AND expires_at>now()
    AND invited_by=${process.env.NEON_SUPERADMIN_ID}`
  if (!(await db.execute(sql`SELECT 1 FROM hometrack.invitations WHERE ${valid}`)).length) return false
  const hash = await hashPassword(password)
  // Consuming the invitation and creating both records must succeed together.
  const result = await db.execute(sql`
    WITH used AS (DELETE FROM hometrack.invitations WHERE ${valid} RETURNING email),
    created AS (INSERT INTO hometrack."user"(name,email,"emailVerified","createdAt","updatedAt")
      SELECT ${name},email,false,now(),now() FROM used RETURNING id)
    INSERT INTO hometrack.account("userId","providerId","accountId",password,"createdAt","updatedAt")
    SELECT id,'credential',id::text,${hash},now(),now() FROM created RETURNING id`)
  return result.length === 1
}
