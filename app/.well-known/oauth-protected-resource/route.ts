import { origin } from "@/lib/site"
import { resource, scopes } from "@/lib/mcp/oauth"

export function GET() {
  return Response.json({ resource, authorization_servers:[origin], scopes_supported:scopes.slice(0,2),
    bearer_methods_supported:["header"], resource_name:"HomeTrack" })
}
