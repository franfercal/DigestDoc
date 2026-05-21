-- 002_folders.sql

CREATE TABLE folders (
  id           UUID        PRIMARY KEY DEFAULT uuidv7(),
  org_id       UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  parent_id    UUID        REFERENCES folders(id) ON DELETE CASCADE,
owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name         TEXT        NOT NULL,
  description  TEXT,
  icon         TEXT,        
  color        TEXT,        -- En hex "#3B82F6")
  level        INTEGER      NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 8),
  created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_folders_updated_at
  BEFORE UPDATE ON folders
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp();

-- Navegar el árbol de carpetas: listar hijos de un padre concreto.
CREATE INDEX idx_folders_parent ON folders(parent_id);

-- Listar carpetas de una org filtradas por nivel.
CREATE INDEX idx_folders_org ON folders(org_id, level);

-- Búsqueda de carpetas por nombre dentro de una org.
-- Usa GIN + pg_trgm para soportar ILIKE '%texto%' de forma eficiente.
CREATE INDEX idx_folders_name_trgm ON folders USING GIN (name gin_trgm_ops);
