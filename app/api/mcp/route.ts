import { db } from "@/lib/db"
import { serve } from "@/lib/mcp/server"

export const runtime = "nodejs"
export const dynamic = "force-dynamic"

export function POST(request:Request) {
  if (process.env.VERCEL_ENV === "preview") return new Response(null, {status:404})
  return serve(request, db)
}
export const GET = POST
