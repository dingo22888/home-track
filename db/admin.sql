ALTER TABLE hometrack.profiles
  ADD COLUMN IF NOT EXISTS disabled_at timestamptz,
  ADD COLUMN IF NOT EXISTS sessions_after timestamptz,
  ADD COLUMN IF NOT EXISTS last_login timestamptz;

ALTER TABLE hometrack.access_links
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz,
  ADD COLUMN IF NOT EXISTS issued_at timestamptz;
ALTER TABLE hometrack.access_links ALTER COLUMN issued_at SET DEFAULT now();
