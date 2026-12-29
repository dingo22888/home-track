CREATE TABLE IF NOT EXISTS hometrack.access_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  label text NOT NULL,
  digest text UNIQUE NOT NULL,
  invited_by uuid NOT NULL CONSTRAINT links_neon_fk REFERENCES neon_auth."user"(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  pending_email text,
  sent_at timestamptz,
  sends integer NOT NULL DEFAULT 0,
  attempts integer NOT NULL DEFAULT 0
);
