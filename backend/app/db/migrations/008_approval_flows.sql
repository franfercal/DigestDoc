-- 008_approval_flows.sql

CREATE TABLE approval_flows (
  id            UUID        PRIMARY KEY  DEFAULT uuidv7(),
  document_id   UUID        NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  submitted_by  UUID        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  reviewer_id   UUID        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  status        TEXT        NOT NULL DEFAULT 'pending'
                              CHECK (status IN ('pending','approved','rejected','cancelled')),
  comment       TEXT,    
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  resolved_at   TIMESTAMPTZ          
);

-- Garantiza que un documento no tenga dos flujos activos simultáneamente.
CREATE UNIQUE INDEX idx_approval_active
  ON approval_flows(document_id)
  WHERE status = 'pending';

CREATE INDEX idx_approval_document  ON approval_flows(document_id);
CREATE INDEX idx_approval_reviewer  ON approval_flows(reviewer_id);
CREATE INDEX idx_approval_submitter ON approval_flows(submitted_by);


CREATE TABLE approval_flow_history (
  id          UUID        PRIMARY KEY DEFAULT uuidv7(),
  flow_id     UUID        NOT NULL REFERENCES approval_flows(id) ON DELETE CASCADE,
  action      TEXT        NOT NULL,   -- 'submitted', 'approved', 'rejected', 'cancelled', 'commented'
  actor_id    UUID        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  comment     TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_approval_history_flow ON approval_flow_history(flow_id);


CREATE TABLE notifications (
  id          UUID        PRIMARY KEY DEFAULT uuidv7(),
  user_id     UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  org_id      UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  type        TEXT        NOT NULL
                            CHECK (type IN (
                              'approval_request','approval_result',
                              'document_shared','expiry_warning','mention'
                            )),
  title       TEXT        NOT NULL,
  body        TEXT,
  payload     JSONB,                  
  read        BOOLEAN     NOT NULL DEFAULT false,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_notifications_user    ON notifications(user_id, created_at DESC);
CREATE INDEX idx_notifications_unread  ON notifications(user_id)
  WHERE read = false;                
