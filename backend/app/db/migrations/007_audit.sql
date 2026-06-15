-- 007_audit.sql

CREATE TABLE audit_logs (
    id             UUID        NOT NULL  DEFAULT uuidv7(),
    org_id         UUID        NOT NULL,
    user_id        UUID,
    action         TEXT        NOT NULL,
    ip_address TEXT,
    resource_type  TEXT,
    user_agent TEXT,
    resolution_level TEXT,
    resource_id    UUID,
    result         TEXT   CHECK (result IN ('allowed', 'denied', 'error')),
    level          TEXT        NOT NULL DEFAULT 'info' 
        CHECK (level IN ('info', 'warning', 'error', 'critical')),
    metadata       JSONB,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (id, created_at)
) PARTITION BY RANGE (created_at);

-- Índices sobre la tabla padre se propagan a todas las particiones.
CREATE INDEX idx_audit_org
    ON audit_logs(org_id,      created_at DESC);

CREATE INDEX idx_audit_user
    ON audit_logs(user_id,     created_at DESC);

CREATE INDEX idx_audit_action
    ON audit_logs(action,      created_at DESC);

CREATE INDEX idx_audit_resource
    ON audit_logs(resource_type, resource_id, created_at DESC);



--  Primera partición:
-- Cada mes hay que añadir la partición del mes siguiente.
CREATE TABLE audit_logs_2026_05
  PARTITION OF audit_logs
  FOR
  VALUES
FROM ('2026-05-01') TO ('2026-06-01');

CREATE TABLE audit_logs_default
  PARTITION OF audit_logs DEFAULT;
