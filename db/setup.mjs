// Run in the selected Vercel environment. Never print rows, query text or credentials.
import postgres from "postgres"
import { readFileSync } from "node:fs"
import { strict as assert } from "node:assert"

const tables = ["profiles","households","memberships","consumers","readings"]
const options = { max:1, prepare:false, connect_timeout:15, onnotice:()=>{} }
const env = process.env
const setup = readFileSync(new URL("./schema.sql",import.meta.url),"utf8")

async function snapshot(db, schema, table) {
  const [row] = await db.unsafe(`select coalesce(jsonb_agg(to_jsonb(t) order by id),'[]')::text as payload from ${schema}."${table}" t`)
  return row.payload
}

async function migrate(target, source) {
  await source.begin("isolation level repeatable read read only",async src=>{
    await src.unsafe("set local time zone 'UTC'")
    const [users] = await src.unsafe(`
      select jsonb_agg(jsonb_build_object('id',u.id,'name',coalesce(p.display_name,u.raw_user_meta_data->>'display_name',split_part(u.email,'@',1)),
        'email',u.email,'created',u.created_at,'updated',coalesce(u.updated_at,u.created_at),
        'password',u.encrypted_password,'identity',i.id))::text payload,
        count(*)::int total, bool_and(u.deleted_at is null and u.banned_until is null and u.email_confirmed_at is not null
        and u.email=lower(u.email) and u.encrypted_password like '$2%' and i.id is not null and p.id is not null) ready
      from auth.users u left join public.profiles p on p.id=u.id
      left join auth.identities i on i.user_id=u.id and i.provider='email'`)
    assert(users.ready && users.total > 0)
    await target`insert into hometrack."user"(id,name,email,"emailVerified","createdAt","updatedAt")
      select id,name,email,true,created,updated from jsonb_to_recordset(${users.payload}::text::jsonb)
      as x(id uuid,name text,email text,created timestamptz,updated timestamptz)`
    await target`insert into hometrack.account(id,"userId","providerId","accountId",password,"createdAt","updatedAt")
      select identity,id,'credential',id::text,password,created,updated from jsonb_to_recordset(${users.payload}::text::jsonb)
      as x(identity uuid,id uuid,password text,created timestamptz,updated timestamptz)`
    const [checked] = await target`select count(*)::int n from hometrack.account a join hometrack."user" u on a."userId"=u.id
      join jsonb_to_recordset(${users.payload}::text::jsonb) as x(id uuid,password text,email text)
      on x.id=u.id and x.email=u.email and x.password=a.password`
    assert(checked.n === users.total)
    for (const table of tables) {
      const payload = await snapshot(src,"public",table)
      const conflict = table === "profiles" ? "on conflict(id) do update set display_name=excluded.display_name,email=excluded.email,created_at=excluded.created_at,updated_at=excluded.updated_at" : ""
      await target.unsafe(`insert into hometrack.${table} select * from jsonb_populate_recordset(null::hometrack.${table},$1::text::jsonb) ${conflict}`,[payload])
      assert(await snapshot(target,"hometrack",table) === payload)
      console.log("Verified",table,JSON.parse(payload).length)
    }
  })
}

async function main() {
  const url=env.NEON_DATABASE_URL_UNPOOLED
  assert(url && env.NEON_DATABASE_URL && env.NEON_BETTER_AUTH_SECRET?.length>=32)
  if (env.VERCEL) {
    assert(env.NEON_PROJECT_ID==="jolly-pond-69937647","Wrong Neon project")
    assert(new URL(url).hostname.endsWith(".neon.tech"))
  }
  assert(new URL(url).hostname === new URL(env.NEON_DATABASE_URL).hostname.replace("-pooler.","."))
  const target=postgres(url,options)
  try {
    await target.begin(async tx=>{
      await tx`select pg_advisory_xact_lock(7194582)`
      await tx.unsafe("set local time zone 'UTC'")
      const [state]=await tx`select to_regclass('hometrack.profiles') is_ready`
      if (!state.is_ready) {
        await tx.unsafe(setup)
        if (env.VERCEL_ENV==="production" || (!env.VERCEL && env.TEST_IMPORT==="1")) {
          const origin=env.POSTGRES_URL_NON_POOLING
          assert(origin)
          if (env.VERCEL) assert(origin.includes("htrrselqofgoaaodkqai") && new URL(origin).hostname.endsWith(".supabase.com") || new URL(origin).hostname==="db.htrrselqofgoaaodkqai.supabase.co")
          const source=postgres(origin,{...options,ssl:env.VERCEL ? "require" : false})
          try { await migrate(tx,source) } finally { await source.end() }
        }
      }
      await tx.unsafe(readFileSync(new URL("./invitations.sql",import.meta.url),"utf8"))
      if (env.VERCEL_ENV==="production") {
        const [check]=await tx`select exists(select from hometrack.account) as ready`
        assert(check.ready)
      }
    })
  } finally { await target.end() }
}
if (env.VERCEL || env.TEST_IMPORT==="1") main().catch(e=>{ console.error("HomeTrack setup failed",e.code || e.name); process.exitCode=1 })
