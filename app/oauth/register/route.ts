import { callback, clientId, reply, scopes } from "@/lib/mcp/oauth"

export async function POST(request: Request) {
  const data = await request.json().catch(() => null)
  if (!Array.isArray(data?.redirect_uris) || data.redirect_uris.length !== 1 || data.redirect_uris[0] !== callback)
    return reply({error:"invalid_redirect_uri"}, 400)
  // Reuse a single public registration for this exact client and callback.
  return reply({
    client_id: clientId, client_name:"ChatGPT", redirect_uris:[callback],
    grant_types:["authorization_code","refresh_token"], response_types:["code"],
    scope:scopes.join(" "), token_endpoint_auth_method:"none",
  }, 201)
}
