"use server"

import { redirect } from "next/navigation"
import { sql } from "drizzle-orm"
import { z } from "zod"
import { currentMember } from "./auth"
import { assess, todayBerlin, validDay, type Neighbors, type Point } from "./reading-check"
import { db } from "./db"
import type { Consumer, Reading, Membership } from "./types"

async function identity() {
  const session = await currentMember()
  if (!session) redirect("/auth/login")
  return session.id
}

export async function memberships() {
  const id = await identity()
  return Array.from(await db.execute<Membership & Record<string, unknown>>(sql`
    SELECT m.*,to_jsonb(h) household FROM hometrack.memberships m
    JOIN hometrack.households h ON m.household_id=h.id WHERE m.user_id=${id}
    ORDER BY m.created_at`))
}

export async function consumers(household: string, active = false) {
  const id = await identity()
  return Array.from(await db.execute<Consumer & Record<string, unknown>>(sql`
    SELECT c.* FROM hometrack.consumers c JOIN hometrack.memberships m USING(household_id)
    WHERE m.user_id=${id} AND c.household_id=${z.uuid().parse(household)}
    ${active ? sql`AND c.is_active` : sql``} ORDER BY c.name`))
}

export async function consumer(key: string) {
  const id = await identity()
  if (!z.uuid().safeParse(key).success) return null
  return (await db.execute<Consumer & Record<string, unknown>>(sql`
    SELECT c.* FROM hometrack.consumers c JOIN hometrack.memberships m USING(household_id)
    WHERE m.user_id=${id} AND c.id=${key}`))[0] ?? null
}

export async function readings(keys: string[]) {
  const id = await identity()
  const ids = z.array(z.uuid()).parse(keys)
  if (!ids.length) return []
  return Array.from(await db.execute<Reading & Record<string, unknown>>(sql`
    SELECT r.id,r.consumer_id,r.created_by,r.notes,r.created_at,r.value::float8 AS value,
      to_char(r.reading_date,'YYYY-MM-DD') AS reading_date,to_jsonb(c) consumer
    FROM hometrack.readings r JOIN hometrack.consumers c ON c.id=r.consumer_id
    JOIN hometrack.memberships m USING(household_id)
    WHERE m.user_id=${id} AND r.consumer_id IN (${sql.join(ids.map(k=>sql`${k}::uuid`),sql`,`)})
    ORDER BY r.reading_date DESC,r.created_at DESC`))
}

const failure = { data: null, error: { message: "Speichern fehlgeschlagen / Could not save" } }
const name = z.string().trim().min(1).max(255)
const optional = z.string().max(10000).nullable()

export async function createHousehold(label: string, address: string | null) {
  const id = await identity()
  try {
    const [row] = await db.execute<{ household_id: string }>(sql`
      WITH h AS (INSERT INTO hometrack.households(name,address,created_by)
        VALUES (${name.parse(label)},${optional.parse(address)},${id}) RETURNING id)
      INSERT INTO hometrack.memberships(user_id,household_id,role)
      SELECT ${id},h.id,'owner' FROM h RETURNING household_id`)
    return { data: row.household_id, error: null }
  } catch { return failure }
}

export async function addConsumer(input: unknown) {
  const id = await identity()
  try {
    const c = z.object({ household_id:z.uuid(), name, unit:name, type:name, location:optional, notes:optional }).parse(input)
    const result = await db.execute(sql`
      INSERT INTO hometrack.consumers(household_id,name,type,unit,location,notes)
      SELECT household_id,${c.name},${c.type},${c.unit},${c.location},${c.notes}
      FROM hometrack.memberships WHERE user_id=${id} AND household_id=${c.household_id} RETURNING id`)
    return result.length ? { error:null } : failure
  } catch { return failure }
}

async function neighbors(conn: Pick<typeof db, "execute">, key: string, day: string): Promise<Neighbors> {
  const rows = await conn.execute<Point & Record<string, unknown>>(sql`
    SELECT to_char(reading_date,'YYYY-MM-DD') AS day, value::float8 AS value FROM (
      (SELECT reading_date,value FROM hometrack.readings
       WHERE consumer_id=${key} AND reading_date < ${day}
       ORDER BY reading_date DESC,created_at DESC LIMIT 2)
      UNION ALL
      (SELECT reading_date,value FROM hometrack.readings
       WHERE consumer_id=${key} AND reading_date >= ${day}
       ORDER BY reading_date,created_at DESC LIMIT 2)
    ) bounds ORDER BY reading_date DESC`)
  const before = rows.filter(r => r.day < day)
  return {
    earlier: before[1] ?? null, previous: before[0] ?? null,
    same: rows.find(r => r.day === day) ?? null,
    next: rows.filter(r => r.day > day).at(-1) ?? null,
  }
}

export async function readingContext(key: string, day: string) {
  if (!validDay(day) || day > todayBerlin() || !(await consumer(key))) return null
  return neighbors(db, key, day)
}

export async function addReading(input: unknown) {
  const id = await identity()
  try {
    const r = z.object({
      consumer_id: z.uuid(), value: z.number().min(0).max(Number.MAX_SAFE_INTEGER),
      reading_date: z.iso.date().refine(validDay), notes: optional,
      confirmation: z.enum(["lower","aboveNext","high"]).nullable().optional(),
    }).parse(input)
    if (r.reading_date > todayBerlin()) return failure
    return await db.transaction(async tx => {
      // Serialize submissions for this meter before checking the surrounding dates.
      const permitted = await tx.execute(sql`
        SELECT c.id FROM hometrack.consumers c JOIN hometrack.memberships m USING(household_id)
        WHERE m.user_id=${id} AND c.id=${r.consumer_id} FOR UPDATE OF c`)
      if (!permitted.length) return failure
      const context = await neighbors(tx, r.consumer_id, r.reading_date)
      const { warning } = assess(r.reading_date, r.value, context)
      if (context.same || (warning && warning !== r.confirmation)) return { conflict: true, context }
      const result = await tx.execute(sql`
        INSERT INTO hometrack.readings(consumer_id,value,reading_date,notes,created_by)
        SELECT c.id,${r.value},${r.reading_date},${r.notes},m.user_id FROM hometrack.consumers c
        JOIN hometrack.memberships m USING(household_id)
        WHERE m.user_id=${id} AND c.id=${r.consumer_id} RETURNING id`)
      return result.length ? { error:null } : failure
    })
  } catch { return failure }
}

export async function syncProfile() {
  const id = await identity()
  await db.execute(sql`UPDATE hometrack.profiles p SET display_name=u.name,updated_at=now()
    FROM neon_auth."user" u WHERE u.id=p.id AND p.id=${id}`)
}

export async function recordedMeters(household: string, day: string) {
  const id = await identity()
  if (!validDay(day) || day > todayBerlin()) throw new Error("Invalid date")
  const rows = await db.execute<{id: string}>(sql`
    SELECT c.id FROM hometrack.consumers c
    JOIN hometrack.memberships m USING(household_id)
    WHERE c.household_id=${z.uuid().parse(household)} AND m.user_id=${id} AND c.is_active
      AND EXISTS (SELECT 1 FROM hometrack.readings r WHERE r.consumer_id=c.id AND r.reading_date=${day})`)
  return rows.map(row => row.id)
}

export async function mcpConnections() {
  const id = await identity()
  return Array.from(await db.execute<{id:string; name:string; can_import:boolean; until:string}>(sql`
    SELECT g.id,h.name,g.can_import,to_char(g.expires_at AT TIME ZONE 'Europe/Berlin','YYYY-MM-DD') AS until
    FROM hometrack.mcp_connections g JOIN hometrack.memberships m ON m.id=g.membership_id AND m.user_id=g.user_id
    JOIN hometrack.households h ON h.id=m.household_id
    WHERE g.user_id=${id} AND g.expires_at>now() AND g.access_hash IS NOT NULL ORDER BY g.created_at DESC`))
}

export async function revokeMcp(key: string) {
  const id = await identity()
  await db.execute(sql`DELETE FROM hometrack.mcp_connections WHERE user_id=${id} AND id=${z.uuid().parse(key)}`)
}
