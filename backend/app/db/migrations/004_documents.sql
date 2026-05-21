-- 004_documents.sql

CREATE TABLE documents (
  id               UUID        PRIMARY KEY  DEFAULT uuidv7(),
  org_id           UUID        NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  folder_id        UUID        REFERENCES folders(id) ON DELETE SET NULL,
  owner_id         UUID        NOT NULL REFERENCES users(id)         ON DELETE RESTRICT,
  title            TEXT        NOT NULL,
  description      TEXT,
  mime_type        TEXT,                  
  extension        TEXT,                    
  size             BIGINT,                  
  storage_path     TEXT,                  
  status           TEXT        NOT NULL DEFAULT 'draft'
                                 CHECK (status IN (
                                   'draft','in_review','approved',
                                   'rejected','expired','deleted'
                                 )),
  text_content     TEXT,                  
  expires_at       TIMESTAMPTZ,            
  thumbnail_path   TEXT,                    -- miniatura 200px en bucket digestdoc-thumbnails
  preview_path     TEXT,                    -- preview 600px o HTML en bucket digestdoc-previews
  current_version  INTEGER     NOT NULL DEFAULT 1,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_documents_folder  ON documents(folder_id);
CREATE INDEX idx_documents_org     ON documents(org_id);
CREATE INDEX idx_documents_status  ON documents(status);

CREATE INDEX idx_documents_expires ON documents(expires_at)
  WHERE expires_at IS NOT NULL;

CREATE INDEX idx_documents_title_trgm ON documents USING GIN (title gin_trgm_ops);

CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION fn_update_timestamp(); 


CREATE TABLE document_versions (
  id             UUID        PRIMARY KEY  DEFAULT uuidv7(),
  document_id    UUID        NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
  version_number INTEGER     NOT NULL,
  storage_path   TEXT        NOT NULL,   
  size           BIGINT      NOT NULL,
  mime_type      TEXT,
  uploaded_by    UUID        NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  comment        TEXT,                   
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX idx_doc_versions_unique ON document_versions(document_id, version_number);
CREATE INDEX        idx_doc_versions_doc    ON document_versions(document_id);
