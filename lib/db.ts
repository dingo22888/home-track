import "server-only"
import postgres from "postgres"
import { drizzle } from "drizzle-orm/postgres-js"
import { pgSchema, uuid, text, boolean, timestamp } from "drizzle-orm/pg-core"

const schema = pgSchema("hometrack")
const date = (key: string) => timestamp(key, { withTimezone: true })
const fields = () => ({
  id: uuid("id").primaryKey(),
  createdAt: date("createdAt").notNull(),
  updatedAt: date("updatedAt").notNull(),
})
const user = schema.table("user", {
  ...fields(), name: text("name").notNull(), email: text("email").unique().notNull(),
  emailVerified: boolean("emailVerified").notNull(), image: text("image"),
})
const session = schema.table("session", {
  ...fields(), userId: uuid("userId").notNull(), token: text("token").unique().notNull(),
  expiresAt: date("expiresAt").notNull(), ipAddress: text("ipAddress"), userAgent: text("userAgent"),
})
const account = schema.table("account", {
  ...fields(), userId: uuid("userId").notNull(), providerId: text("providerId").notNull(),
  accountId: text("accountId").notNull(), password: text("password"),
  accessToken: text("accessToken"), refreshToken: text("refreshToken"), idToken: text("idToken"),
  accessTokenExpiresAt: date("accessTokenExpiresAt"), refreshTokenExpiresAt: date("refreshTokenExpiresAt"),
  scope: text("scope"),
})
const verification = schema.table("verification", {
  ...fields(), identifier: text("identifier").notNull(), value: text("value").notNull(),
  expiresAt: date("expiresAt").notNull(),
})
export const authSchema = { user, session, account, verification }
export const db = drizzle(postgres(process.env.NEON_DATABASE_URL!, { prepare: false, max: 4, idle_timeout: 15 }), { schema: authSchema })
