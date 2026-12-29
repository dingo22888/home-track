import { createHash, randomBytes } from "node:crypto"
import { z } from "zod"
import { origin } from "../site.ts"

export const resource = origin + "/api/mcp"
export const metadataUrl = origin + "/.well-known/oauth-protected-resource/api/mcp"
export const callback = "https://chatgpt.com/connector_platform_oauth_redirect"
export const scopes = ["readings:read", "readings:import", "offline_access"]
export const scopeFor = (write: boolean) => write ? scopes.slice(0,2).join(" ") : scopes[0]
export const secret = () => randomBytes(32).toString("base64url")
export const digest = (value: string) => createHash("sha256").update(value).digest("base64url")
export const tokenPattern = /^[A-Za-z0-9_-]{43}$/

// Only ChatGPT's fixed, issuer-aware callback is registered. Public clients
// cannot supply arbitrary redirect targets or request a different audience.
export const clientId = "hometrack-chatgpt"
export const authorization = z.object({
  response_type: z.literal("code"),
  client_id: z.literal(clientId),
  redirect_uri: z.literal(callback),
  resource: z.literal(resource),
  code_challenge_method: z.literal("S256"),
  code_challenge: z.string().regex(tokenPattern),
  state: z.string().min(1).max(4096),
  scope: z.string().max(120).optional().default(scopeFor(true))
    .refine(s => s.split(" ").every(part => scopes.includes(part)) && s.split(" ").includes(scopes[0])),
})
export function reply(data: unknown, status = 200) {
  return Response.json(data, {status, headers:{"Cache-Control":"no-store", Pragma:"no-cache"}})
}
