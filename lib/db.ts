import "server-only"
import postgres from "postgres"
import { drizzle } from "drizzle-orm/postgres-js"

export const db = drizzle(postgres(process.env.NEON_DATABASE_URL!, {
  prepare: false, max: 4, idle_timeout: 15,
}))
