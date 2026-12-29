-- Manual post-cutover step, after validating the managed deployment.
-- Preserve the prior credentials for rollback, out of the application's schema.
BEGIN;
DO $$
BEGIN
 IF NOT EXISTS (SELECT FROM pg_constraint WHERE conname='profiles_neon_fk'
      AND conrelid='hometrack.profiles'::regclass AND confrelid='neon_auth.user'::regclass)
    OR EXISTS (SELECT FROM hometrack.profiles p LEFT JOIN neon_auth."user" u ON p.id=u.id
      WHERE u.id IS NULL OR lower(u.email) IS DISTINCT FROM lower(p.email))
 THEN RAISE EXCEPTION 'Managed profile mapping incomplete'; END IF;
END $$;
CREATE SCHEMA hometrack_legacy;
REVOKE ALL ON SCHEMA hometrack_legacy FROM PUBLIC;
ALTER TABLE hometrack."user" DISABLE TRIGGER sync_profile;
ALTER TABLE hometrack."user" SET SCHEMA hometrack_legacy;
ALTER TABLE hometrack.account SET SCHEMA hometrack_legacy;
ALTER TABLE hometrack.session SET SCHEMA hometrack_legacy;
ALTER TABLE hometrack.verification SET SCHEMA hometrack_legacy;
ALTER FUNCTION hometrack.sync_profile() SET SCHEMA hometrack_legacy;
COMMIT;
