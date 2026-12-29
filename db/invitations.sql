CREATE TABLE IF NOT EXISTS hometrack.invitations (
  email text PRIMARY KEY,
  digest text UNIQUE NOT NULL,
  invited_by uuid NOT NULL REFERENCES hometrack."user"(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
