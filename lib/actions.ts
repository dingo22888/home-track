"use server"

import { redirect } from "next/navigation"
import { sql } from "drizzle-orm"
import { z } from "zod"
import { currentMember } from "./auth"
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

export async function readings(keys: string[], recent = false) {
  const id = await identity()
  const ids = z.array(z.uuid()).parse(keys)
  if (!ids.length) return []
  return Array.from(await db.execute<Reading & Record<string, unknown>>(sql`
    SELECT r.id,r.consumer_id,r.created_by,r.notes,r.created_at,r.value::float8 AS value,
      to_char(r.reading_date,'YYYY-MM-DD') AS reading_date,to_jsonb(c) consumer
    FROM hometrack.readings r JOIN hometrack.consumers c ON c.id=r.consumer_id
    JOIN hometrack.memberships m USING(household_id)
    WHERE m.user_id=${id} AND r.consumer_id IN (${sql.join(ids.map(k=>sql`${k}::uuid`),sql`,`)})
    ORDER BY r.reading_date DESC,r.created_at DESC ${recent ? sql`LIMIT 100` : sql``}`))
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

export async function addReading(input: unknown) {
  const id = await identity()
  try {
    const r = z.object({ consumer_id:z.uuid(), value:z.number(), reading_date:z.iso.date(), notes:optional }).parse(input)
    const result = await db.execute(sql`
      INSERT INTO hometrack.readings(consumer_id,value,reading_date,notes,created_by)
      SELECT c.id,${r.value},${r.reading_date},${r.notes},m.user_id FROM hometrack.consumers c
      JOIN hometrack.memberships m USING(household_id)
      WHERE m.user_id=${id} AND c.id=${r.consumer_id} RETURNING id`)
    return result.length ? { error:null } : failure
  } catch { return failure }
}

export async function syncProfile() {
  const id = await identity()
  await db.execute(sql`UPDATE hometrack.profiles p SET display_name=u.name,updated_at=now()
    FROM neon_auth."user" u WHERE u.id=p.id AND p.id=${id}`)
}
