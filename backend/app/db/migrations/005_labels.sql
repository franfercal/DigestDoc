-- 005_labels.sql

CREATE TABLE labels (
  id           UUID        PRIMARY KEY  DEFAULT uuidv7(),
  org_id       UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_by   UUID        NOT NULL REFERENCES users(id)         ON DELETE RESTRICT,
  name         TEXT        NOT NULL,
  color        TEXT        NOT NULL DEFAULT '#6B7280',  -- gris neutro por defecto
  description  TEXT,
  scope        TEXT        NOT NULL DEFAULT 'org'
                             CHECK (scope IN ('org', 'user')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Una org no puede tener dos etiquetas con el mismo nombre y ámbito.
CREATE UNIQUE INDEX idx_labels_name_org ON labels(name, org_id, scope);
CREATE INDEX        idx_labels_org      ON labels(org_id);


CREATE TABLE document_labels (
  document_id  UUID        NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  label_id     UUID        NOT NULL REFERENCES labels(id)    ON DELETE CASCADE,
  assigned_by  UUID        REFERENCES users(id) ON DELETE SET NULL,
  assigned_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (document_id, label_id)
);

CREATE INDEX idx_doc_labels_label ON document_labels(label_id);

CREATE TABLE label_permissions (
  id          UUID        PRIMARY KEY  DEFAULT uuidv7(),
  label_id    UUID        NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
  user_id     UUID        NOT NULL REFERENCES users(id)  ON DELETE CASCADE,
  actions     TEXT[]      NOT NULL,   -- ej: ['use', 'edit', 'delete']
  granted_by  UUID        REFERENCES users(id) ON DELETE SET NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (label_id, user_id)
);

CREATE INDEX idx_label_perms_label ON label_permissions(label_id);
CREATE INDEX idx_label_perms_user  ON label_permissions(user_id);
