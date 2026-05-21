-- 006_permissions.sql

CREATE TABLE document_permissions (
  id           UUID        PRIMARY KEY  DEFAULT uuidv7(),
  document_id  UUID        NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  user_id      UUID        NOT NULL REFERENCES users(id)     ON DELETE CASCADE,
  actions      TEXT[]      NOT NULL, 
  granted_by   UUID        REFERENCES users(id) ON DELETE SET NULL,
  expires_at   TIMESTAMPTZ,          
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (document_id, user_id) 
);

CREATE INDEX idx_doc_perms_document ON document_permissions(document_id);
CREATE INDEX idx_doc_perms_user     ON document_permissions(user_id);

CREATE TABLE folder_permissions (
  id          UUID        PRIMARY KEY  DEFAULT uuidv7(),
  folder_id   UUID        NOT NULL REFERENCES folders(id) ON DELETE CASCADE,
  user_id     UUID        NOT NULL REFERENCES users(id)   ON DELETE CASCADE,
  actions     TEXT[]      NOT NULL,
  granted_by  UUID        REFERENCES users(id) ON DELETE SET NULL,
  expires_at  TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (folder_id, user_id)
);

CREATE INDEX idx_folder_perms_folder ON folder_permissions(folder_id);
CREATE INDEX idx_folder_perms_user   ON folder_permissions(user_id);

CREATE TABLE custom_permission_sets (
  id          UUID        PRIMARY KEY  DEFAULT uuidv7(),
  org_id      UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  created_by  UUID        NOT NULL REFERENCES users(id),
  name        TEXT        NOT NULL,
  description TEXT,
  actions     TEXT[]      NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);


CREATE UNIQUE INDEX idx_cps_name ON custom_permission_sets(name, org_id);
CREATE INDEX        idx_cps_org  ON custom_permission_sets(org_id);

CREATE TABLE custom_permission_grants (
  id                  UUID        PRIMARY KEY DEFAULT uuidv7(),
  permission_set_id   UUID        NOT NULL REFERENCES custom_permission_sets(id) ON DELETE CASCADE,
  user_id             UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  resource_type       TEXT        NOT NULL
                                    CHECK (resource_type IN ('document','folder','library')),
  resource_id         UUID        NOT NULL,  
  granted_by          UUID        REFERENCES users(id) ON DELETE SET NULL,
  granted_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at          TIMESTAMPTZ             
);

CREATE INDEX idx_cpg_user_resource ON custom_permission_grants(user_id, resource_id);
CREATE INDEX idx_cpg_permission_set ON custom_permission_grants(permission_set_id);
