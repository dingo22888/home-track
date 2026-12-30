import { PGlite } from "@electric-sql/pglite"
import { PgDialect } from "drizzle-orm/pg-core"
import { readFileSync } from "node:fs"
import assert from "node:assert/strict"
import { randomUUID } from "node:crypto"
import { exchange } from "../lib/mcp/exchange.ts"
import { serve } from "../lib/mcp/server.ts"
import { secret, digest, callback, resource, clientId, authorization } from "../lib/mcp/oauth.ts"
const dialect = new PgDialect()
function wrap(client) {
  return {async execute(statement) {
    const {sql,params} = dialect.sqlToQuery(statement)
    try {return (await client.query(sql,params)).rows} catch(e) {console.error(e.message,sql);throw e}
  },transaction:fn=>client.transaction(tx=>fn(wrap(tx)))}
}
async function run(){
 const pg = new PGlite(), db=wrap(pg)
 const id=randomUUID(),mid=randomUUID(),hid=randomUUID(),cid=randomUUID(),other=randomUUID(),foreign=randomUUID()
 const code=secret(), verifier=secret()
 const param={response_type:"code",client_id:clientId,redirect_uri:callback,resource,state:"stable",code_challenge:digest(verifier),code_challenge_method:"S256"}
 assert(authorization.safeParse(param).success)
 assert(authorization.safeParse({...param,scope:"readings:read readings:import offline_access"}).success)
 assert(!authorization.safeParse({...param,redirect_uri:"https://example.invalid"}).success)
 await pg.exec(`BEGIN;CREATE SCHEMA neon_auth;CREATE TABLE neon_auth."user"(id uuid PRIMARY KEY,email text,"emailVerified" boolean,banned boolean);
 ${readFileSync("db/schema.sql","utf8")}
 ${readFileSync("db/mcp.sql","utf8")}
 ${readFileSync("db/invitations.sql","utf8")}
 ${readFileSync("db/admin.sql","utf8")}
 INSERT INTO neon_auth."user" VALUES ('${id}','demo@example.invalid',true,false);
 INSERT INTO profiles(id,email) VALUES ('${id}','demo@example.invalid');
 INSERT INTO households(id,name) VALUES ('${hid}','Private'),('${other}','Other');
 INSERT INTO memberships(id,user_id,household_id) VALUES ('${mid}','${id}','${hid}');
 INSERT INTO consumers(id,household_id,name,unit) VALUES ('${cid}','${hid}','Gas','m³'),('${foreign}','${other}','Gas','m³');
 INSERT INTO mcp_connections(user_id,membership_id,client_id,resource,can_import,code_hash,challenge)
 VALUES ('${id}','${mid}','${clientId}','${resource}',true,'${digest(code)}','${digest(verifier)}');
 COMMIT;`)
 const token=body=>exchange(new Request(resource,{method:"POST",body:new URLSearchParams({resource,client_id:clientId,...body})}),db)
 const auth={grant_type:"authorization_code",code,code_verifier:verifier,redirect_uri:callback}
 assert.equal((await token({...auth,code_verifier:secret()})).status,400)
 assert.equal((await token({...auth,resource:"https://example.invalid"})).status,400)
 const pair=await (await token(auth)).json()
 assert(pair.access_token)
 assert.equal((await token(auth)).status,400)
 const renewed=await (await token({grant_type:"refresh_token",refresh_token:pair.refresh_token})).json()
 assert(renewed.refresh_token)
 assert.equal((await token({grant_type:"refresh_token",refresh_token:pair.refresh_token})).status,400)
 async function rpc(method,params={},bearer=renewed.access_token){
   const response=await serve(new Request(resource,{method:"POST",headers:{authorization:"Bearer "+bearer,accept:"application/json, text/event-stream","content-type":"application/json"},body:JSON.stringify({jsonrpc:"2.0",id:1,method,params})}),db)
   if(response.status!==200)return response.status
   const body=await response.json()
   if(body.error)throw new Error(JSON.stringify(body.error))
   return body.result
 }
 const call=async(name,args={})=>JSON.parse((await rpc("tools/call",{name,arguments:args})).content[0].text)
 assert.equal(await rpc("tools/list",{},pair.access_token),401)
 assert((await rpc("initialize",{protocolVersion:"2025-11-25",capabilities:{},clientInfo:{name:"test",version:"1"}})).serverInfo)
 assert.equal((await rpc("tools/list")).tools.length,10)
 assert.equal((await call("list_consumers")).meters.length,1)
 assert.equal((await call("get_readings",{consumer_id:foreign})).error,"invalid_meter")
 const entries=Array.from({length:100},(_,i)=>({day:new Date(Date.UTC(2023,0,1+7*i)).toISOString().slice(0,10),value:100+i}))
 const input={consumer_id:cid,unit:"m³",entries}
 assert.equal((await call("preview_readings",{...input,consumer_id:foreign})).error,"check_meter_and_unit")
 assert.equal((await call("preview_readings",{...input,unit:"kWh"})).error,"check_meter_and_unit")
 const preview=await call("preview_readings",input)
 assert.equal(preview.counts.ready,100)
 assert.equal((await call("get_readings",{consumer_id:cid})).readings.length,0)
 await pg.query("insert into hometrack.readings(consumer_id,value,reading_date) values ($1,$2,$3)",[cid,100,entries[0].day])
 const batch={batch_id:preview.batch_id}
 const imported=await call("import_readings",batch)
 assert.equal(imported.inserted,99)
 assert.equal((await call("import_readings",batch)).replay,true)
 assert.equal((await call("preview_readings",input)).counts.duplicate,100)
 assert.equal((await call("get_readings",{consumer_id:cid})).readings.length,100)
 assert.equal((await call("get_consumption",{consumer_id:cid,from:"2023-01-01",to:"2025-12-31"})).consumption,99)
 await pg.exec("UPDATE hometrack.mcp_connections SET can_import=false")
 assert.equal((await rpc("tools/list")).tools.length,8)
 assert.equal((await call("import_readings",batch)).error,"not_available")
 await pg.exec("DELETE FROM hometrack.mcp_connections")
 assert.equal(await rpc("tools/list"),401)
 await pg.close()
 console.log("OK OAuth, refresh, scope, isolation, MCP initialize/list/call, import, repeat, revoke")
}
run().catch(e=>{console.error(e.message,e.stack?.slice(0,300));process.exit(1)})
