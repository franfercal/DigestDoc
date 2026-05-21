-- 003_org_permissions.sql

CREATE TABLE organization_permission (
  id          UUID        PRIMARY KEY  DEFAULT uuidv7(),
  org_id      UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id     UUID        NOT NULL REFERENCES users(id)         ON DELETE CASCADE,
  actions     TEXT[]      NOT NULL,   -- ej: ['manage_users', 'view_audit']
  granted_by  UUID        REFERENCES users(id) ON DELETE SET NULL,
  expires_at  TIMESTAMPTZ,           
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, user_id) 
);

CREATE INDEX idx_org_perm_user ON organization_permission(user_id);
CREATE INDEX idx_org_perm_org  ON organization_permission(org_id);