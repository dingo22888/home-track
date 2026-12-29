import { db } from "@/lib/db"
import { exchange } from "@/lib/mcp/exchange"

export function POST(request: Request) {
  if (process.env.VERCEL_ENV === "preview") return new Response(null, {status:404})
  return exchange(request, db)
}
