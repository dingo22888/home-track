"use server"

import { sql } from "drizzle-orm"
import { z } from "zod"
import { db } from "./db"
import { superadmin } from "./auth"

export async function overview() {
  const admin = await superadmin()
  if (!admin) return null
  const [counts] = await db.execute<{homes:number,meters:number,readings:number}>(sql`
    SELECT (SELECT count(*)::int FROM hometrack.households) homes,
           (SELECT count(*)::int FROM hometrack.consumers) meters,
           (SELECT count(*)::int FROM hometrack.readings) readings`)
  const users = await db.execute<{
    id:string, name:string, email:string, joined:string, login:string|null,
    disabled:boolean, self:boolean, removable:boolean
  }>(sql`
    SELECT p.id,p.display_name AS name,p.email,p.created_at AS joined,
      greatest(p.last_login,(SELECT max(s."createdAt") FROM neon_auth."session" s WHERE s."userId"=p.id)) AS login,
      p.disabled_at IS NOT NULL AS disabled, p.id=${admin} AS self,
      NOT EXISTS(SELECT FROM hometrack.memberships WHERE user_id=p.id)
        AND NOT EXISTS(SELECT FROM hometrack.households WHERE created_by=p.id)
        AND NOT EXISTS(SELECT FROM hometrack.readings WHERE created_by=p.id) AS removable
    FROM hometrack.profiles p ORDER BY self DESC, lower(p.email)`)
  return {counts,users:Array.from(users),checked:new Date().toISOString()}
}

const actions = z.enum(["disable","enable","revoke","remove"])
export async function manageAccount(key:string, command:z.infer<typeof actions>) {
  const admin = await superadmin()
  const target = z.uuid().safeParse(key)
  if (!admin || !target.success || !actions.safeParse(command).success) return false
  const id = target.data
  return db.transaction(async tx=>{
    const [user] = await tx.execute(sql`
      SELECT disabled_at FROM hometrack.profiles WHERE id=${id} AND id<>${admin} FOR UPDATE`)
    if (!user) return false
    if (command==="remove") {
      const removed = await tx.execute(sql`
        DELETE FROM hometrack.profiles WHERE id=${id} AND disabled_at IS NOT NULL
          AND NOT EXISTS (SELECT FROM hometrack.memberships WHERE user_id=${id})
          AND NOT EXISTS (SELECT FROM hometrack.households WHERE created_by=${id})
          AND NOT EXISTS (SELECT FROM hometrack.readings WHERE created_by=${id})
        RETURNING id`)
      return removed.length===1
    }
    if (command==="enable" && !user.disabled_at || command==="disable" && user.disabled_at) return false
    await tx.execute(sql`
      UPDATE hometrack.profiles SET sessions_after=clock_timestamp(),
        disabled_at=CASE WHEN ${command}::text='disable' THEN now()
          WHEN ${command}::text='enable' THEN NULL ELSE disabled_at END WHERE id=${id}`)
    await tx.execute(sql`DELETE FROM hometrack.mcp_connections WHERE user_id=${id}`)
    return true
  })
}
