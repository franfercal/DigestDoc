-- 001_init.sql

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE TYPE plan_type AS ENUM ('free', 'basic', 'enterprise', 'full_version');

-- Trigger  para actualizar el campo updated_at
CREATE OR REPLACE FUNCTION fn_update_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Tabla: organizations
CREATE TABLE organizations (
  id          UUID        PRIMARY KEY DEFAULT uuidv7(),
  name        TEXT        NOT NULL,
  slug        TEXT        NOT NULL UNIQUE,
  plan        plan_type,
  settings    JSONB       NOT NULL DEFAULT '{}',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION fn_generate_org_slug()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.slug IS NULL OR NEW.slug = '' THEN
    NEW.slug := regexp_replace(
      regexp_replace(
        translate(lower(NEW.name),
          'áàäâãéèëêíìïîóòöôõúùüûñç',
          'aaaaaeeeeiiiioooooouuuunc'
        ),
        '[^a-z0-9\s-]', '', 'g'
      ),
      '\s+', '-', 'g'
    ) || '-' || right(NEW.id::text, 8);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_org_slug
  BEFORE INSERT ON organizations
  FOR EACH ROW EXECUTE FUNCTION fn_generate_org_slug();

CREATE TRIGGER trg_organizations_updated_at
  BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();


-- Tabla: users
CREATE TABLE users (
  id              UUID        PRIMARY KEY DEFAULT uuidv7 (),
  email           TEXT        NOT NULL UNIQUE,
  password_hash   TEXT        NOT NULL,
  name            TEXT        NOT NULL,
  avatar_url      TEXT,
  is_superadmin  BOOLEAN     NOT NULL DEFAULT false,
  last_login_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

CREATE INDEX idx_users_name ON users(name);

-- Tabla: user_phone
CREATE TABLE user_phone (
  id          UUID        PRIMARY KEY DEFAULT uuidv7(),
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  number      TEXT        NOT NULL,
  is_primary  BOOLEAN     NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_user_phone_user ON user_phone(user_id);


-- Tabla: user_organizations
CREATE TABLE user_organizations (
  id           UUID        PRIMARY KEY DEFAULT uuidv7(),
  user_id      UUID        NOT NULL REFERENCES users(id)         ON DELETE CASCADE, 
  org_id       UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  role         TEXT        NOT NULL DEFAULT 'viewer'
                             CHECK (role IN ('owner','admin','manager','editor','viewer')),
  status       TEXT        NOT NULL DEFAULT 'invited'
                             CHECK (status IN ('invited','active','suspended')),
  invited_by   UUID        REFERENCES users(id) ON DELETE SET NULL,
  joined_at    TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, org_id)
);

-- idx_user_orgs_user ELIMINADO por ser redundante con el UNIQUE de arriba.
CREATE INDEX idx_user_orgs_org ON user_organizations(org_id);


-- Tabla: token_refresh
CREATE TABLE token_refresh (
  id           UUID        PRIMARY KEY DEFAULT uuidv7(),
  user_id      UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash   TEXT        NOT NULL UNIQUE, -- Crea índice único automático
  expires_at   TIMESTAMPTZ NOT NULL,
  revoked      BOOLEAN     NOT NULL DEFAULT false,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_token_refresh_user ON token_refresh(user_id);
CREATE INDEX idx_token_refresh_active ON token_refresh(user_id)
  WHERE revoked = false;