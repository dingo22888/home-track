-- Applied once in a transaction. Preserve profile IDs, including the superadmin.
-- Fail closed on conflicting managed identities. No legacy credentials are copied.
INSERT INTO neon_auth."user"(id,name,email,"emailVerified",image,"createdAt","updatedAt")
SELECT id,name,email,"emailVerified",image,"createdAt","updatedAt" FROM hometrack."user"
ON CONFLICT(id) DO NOTHING;

DO $$
BEGIN
 IF EXISTS (
   SELECT FROM hometrack.profiles p LEFT JOIN neon_auth."user" n ON p.id=n.id
   WHERE n.id IS NULL OR NOT n."emailVerified" OR lower(n.email) IS DISTINCT FROM lower(p.email)
 ) THEN RAISE EXCEPTION 'Profile mismatch'; END IF;
END $$;

ALTER TABLE hometrack.profiles DROP CONSTRAINT profiles_id_fkey,
  ADD CONSTRAINT profiles_neon_fk FOREIGN KEY(id) REFERENCES neon_auth."user"(id) ON DELETE RESTRICT;
ALTER TABLE hometrack.access_links DROP CONSTRAINT access_links_invited_by_fkey,
  ADD CONSTRAINT links_neon_fk FOREIGN KEY(invited_by) REFERENCES neon_auth."user"(id) ON DELETE CASCADE;
