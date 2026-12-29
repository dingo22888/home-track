CREATE SCHEMA hometrack;
REVOKE ALL ON SCHEMA hometrack FROM public;
SET LOCAL search_path TO hometrack;

CREATE TABLE profiles (
 id uuid PRIMARY KEY CONSTRAINT profiles_neon_fk REFERENCES neon_auth."user"(id) ON DELETE RESTRICT, display_name text, email text,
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
