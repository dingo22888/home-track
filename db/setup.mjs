import postgres from "postgres"
import { readFileSync } from "node:fs"
import { strict as assert } from "node:assert"

const env = process.env
async function setup() {
  const url = env.NEON_DATABASE_URL_UNPOOLED
  assert(env.NEON_PROJECT_ID === "jolly-pond-69937647")
  assert(url && env.NEON_DATABASE_URL && env.NEON_AUTH_BASE_URL && env.NEON_BETTER_AUTH_SECRET?.length >= 32)
  const host = new URL(url).hostname
  assert(host.endsWith(".neon.tech") && host === new URL(env.NEON_DATABASE_URL).hostname.replace("-pooler.","."))
  const db = postgres(url,{max:1,prepare:false,onnotice:()=>{}})
  try {
    await db.begin(async tx=>{
      await tx`SELECT pg_advisory_xact_lock(7194582)`
      const [state] = await tx`SELECT to_regclass('hometrack.profiles') ready,
        EXISTS(SELECT FROM pg_constraint WHERE conname='profiles_neon_fk'
        AND conrelid=to_regclass('hometrack.profiles')) migrated`
      if (!state.ready) {
        assert(env.VERCEL_ENV !== "production")
        await tx.unsafe(readFileSync(new URL("./schema.sql",import.meta.url),"utf8"))
        await tx.unsafe(readFileSync(new URL("./invitations.sql",import.meta.url),"utf8"))
      }
      if (state.ready && !state.migrated) await tx.unsafe(readFileSync(new URL("./managed-auth.sql",import.meta.url),"utf8"))
      await tx.unsafe(readFileSync(new URL("./mcp.sql",import.meta.url),"utf8"))
      await tx.unsafe(readFileSync(new URL("./admin.sql",import.meta.url),"utf8"))
      if (env.VERCEL_ENV === "production") {
        assert(env.NEON_SUPERADMIN_ID)
        const rows = await tx`SELECT p.id FROM hometrack.profiles p JOIN neon_auth."user" u ON u.id=p.id
          WHERE u."emailVerified" AND p.id=${env.NEON_SUPERADMIN_ID}`
        assert(rows.length===1)
      }
    })
  } finally {await db.end()}
}
if (env.VERCEL) setup().catch(err=>{console.error("Managed Auth setup failed",err.code || err.name);process.exitCode=1})
