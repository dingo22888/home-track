// Exercise the actual server actions with an isolated PostgreSQL and fake auth provider.
import { PGlite } from "@electric-sql/pglite"
import { PgDialect } from "drizzle-orm/pg-core"
import { readFileSync } from "node:fs"
import { registerHooks } from "node:module"
import { randomUUID } from "node:crypto"
import assert from "node:assert/strict"

const pg = new PGlite()
const dialect = new PgDialect()
function wrap(client) {
  return {async execute(statement) {
    const {sql,params} = dialect.sqlToQuery(statement)
    return (await client.query(sql,params)).rows
  },transaction:fn=>client.transaction(tx=>fn(wrap(tx)))}
}
globalThis.adminDb = wrap(pg)
registerHooks({resolve(spec,ctx,next) {
  const mock = {
    "./db":"export const db=globalThis.adminDb",
    "server-only":"export {}",
    "@neon/auth/next/server":"export const createNeonAuth=()=>({getSession:async()=>({data:globalThis.actor})})",
  }[spec]
  if(mock) return {shortCircuit:true,url:"data:text/javascript,"+encodeURIComponent(mock)}
  return next(spec==="./auth"?"./auth.ts":spec,ctx)
}})
const {currentMember} = await import("../lib/auth.ts")
const {overview,manageAccount} = await import("../lib/admin.ts")
const {invitationHistory,invite,prepareInvite,acceptInvite,revokeInvite} = await import("../lib/invitations.ts")
const root = process.env.NEON_SUPERADMIN_ID = randomUUID()
const schema = name=>readFileSync("db/"+name+".sql","utf8")
await pg.exec(`BEGIN; CREATE SCHEMA neon_auth;
  CREATE TABLE neon_auth."user"(id uuid PRIMARY KEY,email text UNIQUE,name text,"createdAt" timestamptz,"updatedAt" timestamptz,"emailVerified" boolean,banned boolean);
  CREATE TABLE neon_auth.session(id uuid PRIMARY KEY,"userId" uuid,"createdAt" timestamptz DEFAULT now(),"expiresAt" timestamptz DEFAULT now()+interval '1 day');
  ${schema("schema")}
  ${schema("invitations")}
  ${schema("mcp")}
  ${schema("admin")}
  ${schema("admin")}
  INSERT INTO neon_auth."user"(id,email,"emailVerified") VALUES ('${root}','root@example.org',true);
  INSERT INTO profiles(id,email) SELECT id,email FROM neon_auth."user";
  COMMIT;`)
async function login(email) {
  const session=randomUUID()
  const {rows:[{id}]}=await pg.query('UPDATE neon_auth."user" SET "emailVerified"=true WHERE email=$1 RETURNING id',[email])
  await pg.query('INSERT INTO neon_auth.session(id,"userId") VALUES ($1,$2)',[session,id])
  return {user:{id,email,emailVerified:true},session:{id:session}}
}
const admin=globalThis.actor=await login("root@example.org")
assert.equal(await manageAccount(root.toUpperCase(),"disable"),false)
assert.equal(await invite("X",1000),null)
const first=await invite("Guest",1)
const [{id}]=await invitationHistory()
const token=await invite("Guest",7,id)
const email="guest@example.org"
assert.equal(await prepareInvite({token:first,email}),false)
assert.equal(await invite("X",7,id),null)
assert.equal(await prepareInvite({token,email}),true)
const guest=globalThis.actor=await login(email)
const uid=guest.user.id
assert.equal(await currentMember(),null)
assert(await acceptInvite({token,email,name:"Guest"}))
assert.equal(await acceptInvite({token,email,name:"Guest"}),false)
assert.equal((await currentMember()).id,uid)
assert.equal(await overview(),null)
assert.equal(await invite("Other"),null)
assert.equal(await manageAccount(root,"disable"),false)
globalThis.actor=admin
assert.equal((await overview()).users.length,2)
assert.deepEqual((await invitationHistory()).map(x=>x.status).sort(),["accepted","revoked"])
const unused=await invite("Other")
assert(await revokeInvite((await invitationHistory())[0].id))
assert.equal(await prepareInvite({token:unused,email:"another@example.org"}),false)
assert(await manageAccount(uid,"revoke"))
globalThis.actor=guest
assert.equal(await currentMember(),null)
globalThis.actor=await login(email)
assert(await currentMember())
globalThis.actor=admin
assert(await manageAccount(uid,"disable"))
globalThis.actor=await login(email)
assert.equal(await currentMember(),null)
globalThis.actor=admin
assert(await manageAccount(uid,"enable"))
assert.equal(await manageAccount(uid,"remove"),false)
await pg.query("INSERT INTO hometrack.households(name,created_by) VALUES ('private',$1)",[uid])
assert(await manageAccount(uid,"disable"))
assert.equal(await manageAccount(uid,"remove"),false)
assert(!(JSON.stringify(await overview()).includes("private")))
await pg.close()
console.log("OK admin, privacy, session revocation, disable, enable, deletion guards and single-use invitations")
