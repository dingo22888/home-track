"use server"

import { createHash, randomBytes } from "node:crypto"
import { headers } from "next/headers"
import { hashPassword } from "better-auth/crypto"
import { sql } from "drizzle-orm"
import { z } from "zod"
import { auth } from "./auth"
import { db } from "./db"

const digest = (token: string) => createHash("sha256").update(token).digest("hex")
const identity = z.object({
  token:z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  email:z.string().trim().toLowerCase().pipe(z.email().max(254))
})

async function superadmin() {
  const session = await auth.api.getSession({ headers: await headers() })
  const id = session?.user.id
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

// Use the managed OTP service only for mailbox verification. Never turn a
// standalone Neon session into a HomeTrack login or return codes to clients.
async function neonCode(email: string, otp?: string) {
  const base = process.env.NEON_AUTH_BASE_URL
  if (!base) return false
  try {
    const endpoint = otp ? "check-verification-otp" : "send-verification-otp"
    const response = await fetch(base.replace(/\/$/,"") + "/email-otp/" + endpoint, {
      method:"POST", cache:"no-store", redirect:"error", signal:AbortSignal.timeout(15000),
      headers:{"Content-Type":"application/json", Origin:"https://home-track.krausonline.de"},
      body:JSON.stringify({ email, type:"sign-in", otp }),
    })
    return response.ok && (await response.json()).success === true
  } catch { return false }
}

function validLink(token: string) {
  return sql`digest=${digest(token)} AND expires_at>now() AND invited_by=${process.env.NEON_SUPERADMIN_ID}`
}

export async function requestCode(input: unknown) {
  const parsed = identity.safeParse(input)
  if (!parsed.success || !process.env.NEON_SUPERADMIN_ID) return false
  const {token,email} = parsed.data
  const row = await db.execute(sql`
    UPDATE hometrack.access_links SET sends=sends+1, sent_at=now(), pending_email=${email}, attempts=0
    WHERE ${validLink(token)} AND sends<5 AND (sent_at IS NULL OR sent_at<now()-interval '60 seconds')
    AND NOT EXISTS (SELECT FROM hometrack."user" WHERE lower(email)=${email}) RETURNING id`)
  return row.length === 1 && await neonCode(email)
}

export async function acceptInvite(input: unknown) {
  const parsed = identity.extend({
    name:z.string().trim().min(1).max(100), password:z.string().min(8).max(128),
    otp:z.string().trim().regex(/^\d{6}$/)
  }).safeParse(input)
  if (!parsed.success || !process.env.NEON_SUPERADMIN_ID) return false
  const {token,email,name,password,otp} = parsed.data
  const valid = sql`${validLink(token)} AND pending_email=${email} AND sent_at > now()-interval '10 minutes'`
  const [reservation] = await db.execute<{sends:number}>(sql`
    UPDATE hometrack.access_links SET attempts=attempts+1 WHERE ${valid} AND attempts<5 RETURNING sends`)
  if (!reservation || !await neonCode(email, otp)) return false
  const hash = await hashPassword(password)
  // Recheck the link after the network round trip. A revoke, resend or concurrent
  // redemption invalidates this reservation before either account row is created.
  try {
    const result = await db.execute(sql`
      WITH used AS (DELETE FROM hometrack.access_links WHERE ${valid} AND sends=${reservation.sends} RETURNING pending_email),
      created AS (INSERT INTO hometrack."user"(name,email,"emailVerified","createdAt","updatedAt")
        SELECT ${name},pending_email,true,now(),now() FROM used RETURNING id)
      INSERT INTO hometrack.account("userId","providerId","accountId",password,"createdAt","updatedAt")
      SELECT id,'credential',id::text,${hash},now(),now() FROM created RETURNING id`)
    return result.length === 1
  } catch { return false }
}
