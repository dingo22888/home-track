CREATE TABLE IF NOT EXISTS hometrack.mcp_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id uuid NOT NULL REFERENCES hometrack.memberships(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES hometrack.profiles(id) ON DELETE CASCADE,
  client_id text NOT NULL,
  resource text NOT NULL,
  can_import boolean NOT NULL,
  code_hash text UNIQUE,
  challenge text,
  access_hash text UNIQUE,
  refresh_hash text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  access_until timestamptz,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '5 minutes'
);
REVOKE ALL ON hometrack.mcp_connections FROM PUBLIC;
CREATE INDEX IF NOT EXISTS mcp_connections_user ON hometrack.mcp_connections(user_id);

CREATE TABLE IF NOT EXISTS hometrack.mcp_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid NOT NULL REFERENCES hometrack.mcp_connections ON DELETE CASCADE,
  consumer_id uuid NOT NULL REFERENCES hometrack.consumers ON DELETE CASCADE,
  unit text NOT NULL,
  entries jsonb NOT NULL,
  receipt jsonb,
  expires_at timestamptz NOT NULL DEFAULT now() + interval '1 hour'
);
REVOKE ALL ON hometrack.mcp_batches FROM PUBLIC;
CREATE INDEX IF NOT EXISTS mcp_batches_expiry ON hometrack.mcp_batches(expires_at);
