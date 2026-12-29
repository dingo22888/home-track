import { sql } from "drizzle-orm"
import type { db } from "../db.ts"
import { callback, clientId, digest, reply, resource, scopeFor, secret, tokenPattern } from "./oauth.ts"

export async function exchange(request: Request, conn: typeof db) {
  const fail = () => reply({error:"invalid_grant"},400)
  if (!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")) return fail()
  const form = new URLSearchParams(await request.text())
  if (form.get("client_id") !== clientId || form.get("resource") !== resource) return fail()
  const code = form.get("code") ?? ""
  const verifier = form.get("code_verifier") ?? ""
  const refresh = form.get("refresh_token") ?? ""
  const grant = form.get("grant_type")
  let condition
  if (grant === "authorization_code" && tokenPattern.test(code) &&
      /^[A-Za-z0-9._~-]{43,128}$/.test(verifier) && form.get("redirect_uri") === callback) {
    condition = sql`code_hash=${digest(code)} AND challenge=${digest(verifier)}`
  } else if (grant === "refresh_token" && tokenPattern.test(refresh)) {
    condition = sql`refresh_hash=${digest(refresh)}`
  } else return fail()

  const accessToken = secret(), refreshToken = secret()
  // Refreshes rotate both tokens without extending the original 30-day grant.
  const [row] = await conn.execute<{can_import:boolean}>(sql`
    UPDATE hometrack.mcp_connections SET code_hash=NULL,challenge=NULL,
      access_hash=${digest(accessToken)}, refresh_hash=${digest(refreshToken)},
      access_until=now()+interval '1 hour', expires_at=created_at+interval '30 days'
    WHERE ${condition} AND expires_at>now() AND client_id=${clientId} AND resource=${resource}
    RETURNING can_import`)
  if (!row) return fail()
  return reply({token_type:"Bearer", access_token:accessToken, refresh_token:refreshToken,
    expires_in:3600,scope:scopeFor(row.can_import)})
}
