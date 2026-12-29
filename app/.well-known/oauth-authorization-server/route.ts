import { origin } from "@/lib/site"
import { scopes } from "@/lib/mcp/oauth"

export function GET() {
  return Response.json({
    issuer: origin,
    authorization_endpoint: origin + "/oauth/authorize",
    token_endpoint: origin + "/oauth/token",
    registration_endpoint: origin + "/oauth/register",
    authorization_response_iss_parameter_supported: true,
    token_endpoint_auth_methods_supported: ["none"],
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    scopes_supported: scopes,
    code_challenge_methods_supported: ["S256"],
  })
}
