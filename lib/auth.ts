import { betterAuth } from "better-auth"
import { drizzleAdapter } from "better-auth/adapters/drizzle"
import { verifyPassword } from "better-auth/crypto"
import { compare } from "bcryptjs"
import { db, authSchema } from "./db"

const production = process.env.VERCEL_ENV === "production"
const hosts = [
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  ...(production ? ["home-track.krausonline.de", "kraus-mansion-home-track.vercel.app", "home-track-tobikraus.vercel.app"] : []),
].filter((h): h is string => !!h)
export const auth = betterAuth({
  baseURL: production ? "https://home-track.krausonline.de" : hosts.length ? "https://" + hosts[0] : process.env.BETTER_AUTH_URL,
  trustedOrigins: hosts.map(host => "https://" + host),
  secret: process.env.NEON_BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema: authSchema }),
  advanced: { database: { generateId: "uuid" } },
  emailAndPassword: {
    enabled: true,
    disableSignUp: process.env.NEXT_PUBLIC_REGISTRATION !== "open",
    password: {
      verify: ({hash, password}) => /^\$2[aby]\$/.test(hash)
        ? compare(password, hash)
        : verifyPassword({hash, password}),
    },
  },
})
