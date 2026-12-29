CREATE SCHEMA hometrack;
REVOKE ALL ON SCHEMA hometrack FROM public;
SET LOCAL search_path TO hometrack;

CREATE TABLE "user" (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, email text UNIQUE NOT NULL, "emailVerified" boolean NOT NULL,
 image text, "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL
);
CREATE TABLE account (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "userId" uuid NOT NULL REFERENCES "user" ON DELETE CASCADE,
 "providerId" text NOT NULL, "accountId" text NOT NULL, password text,
 "accessToken" text, "refreshToken" text, "idToken" text, scope text,
 "accessTokenExpiresAt" timestamptz, "refreshTokenExpiresAt" timestamptz,
 "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL, UNIQUE ("providerId","accountId")
);
CREATE INDEX ON account ("userId");
CREATE TABLE session (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), "userId" uuid NOT NULL REFERENCES "user" ON DELETE CASCADE,
 token text UNIQUE NOT NULL, "expiresAt" timestamptz NOT NULL, "ipAddress" text, "userAgent" text,
 "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL
);
CREATE INDEX ON session ("userId");
CREATE TABLE verification (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), identifier text NOT NULL, value text NOT NULL, "expiresAt" timestamptz NOT NULL,
 "createdAt" timestamptz NOT NULL, "updatedAt" timestamptz NOT NULL
);
CREATE INDEX ON verification (identifier);
CREATE TABLE profiles (
 id uuid PRIMARY KEY REFERENCES "user" ON DELETE CASCADE, display_name text, email text,
 created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
CREATE TABLE households (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL, address text,
 created_by uuid REFERENCES profiles ON DELETE SET NULL, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
CREATE TABLE memberships (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid NOT NULL REFERENCES profiles ON DELETE CASCADE,
 household_id uuid NOT NULL REFERENCES households ON DELETE CASCADE, role text NOT NULL DEFAULT 'member'
 CHECK(role IN ('owner','admin','member')), created_at timestamptz DEFAULT now(), UNIQUE(user_id,household_id)
);
CREATE TABLE consumers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), household_id uuid NOT NULL REFERENCES households ON DELETE CASCADE,
 name text NOT NULL, type text NOT NULL DEFAULT 'custom', unit text NOT NULL, description text, location text, notes text,
 is_active boolean NOT NULL DEFAULT true, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
CREATE INDEX ON consumers (household_id);
CREATE TABLE readings (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), consumer_id uuid NOT NULL REFERENCES consumers ON DELETE CASCADE,
 value numeric NOT NULL, reading_date date NOT NULL, notes text, created_by uuid REFERENCES profiles ON DELETE SET NULL,
 created_at timestamptz DEFAULT now()
);
CREATE INDEX ON readings (consumer_id,reading_date DESC);
CREATE FUNCTION hometrack.sync_profile() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 INSERT INTO hometrack.profiles (id,display_name,email) VALUES (NEW.id,NEW.name,NEW.email)
 ON CONFLICT(id) DO UPDATE SET display_name=NEW.name,email=NEW.email,updated_at=now();
 RETURN NEW;
END $$;
CREATE TRIGGER sync_profile AFTER INSERT OR UPDATE OF name,email ON "user"
 FOR EACH ROW EXECUTE FUNCTION hometrack.sync_profile();
