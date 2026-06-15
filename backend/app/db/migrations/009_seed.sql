-- 009_seed.sql

-- ── 1. Organización ───────────────────────────────────────────────────────────
INSERT INTO organizations (id, name, slug, plan, settings)
VALUES (
  'a0000000-0000-0000-0000-000000000001',
  'Prueba Corporation',
  'prueba-corporation-a0000000',
  'enterprise',
  '{"maxStorageGB": 100, "allowExternalShare": true}'
);


-- ── 2. Usuarios ───────────────────────────────────────────────────────────────
-- Contraseña común de desarrollo: Admin1234!  (bcrypt cost 10)
INSERT INTO users (id, email, password_hash, name, is_superadmin, is_active)
VALUES
  (
    'b0000000-0000-0000-0000-000000000001',
    'admin@prueba.com',
    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
    'Admin DigestDoc',
    true,
    true
  ),
  (
    'b0000000-0000-0000-0000-000000000002',
    'editor@prueba.com',
    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
    'Editor Test',
    false,
    true
  ),
  (
    'b0000000-0000-0000-0000-000000000003',
    'viewer@prueba.com',
    '$2b$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi',
    'Viewer Test',
    false,
    true
  );


-- ── 3. Membresías en la organización ─────────────────────────────────────────
INSERT INTO user_organizations (user_id, org_id, role, status, joined_at)
VALUES
  ('b0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000001', 'owner',  'active', now()),
  ('b0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'editor', 'active', now()),
  ('b0000000-0000-0000-0000-000000000003', 'a0000000-0000-0000-0000-000000000001', 'viewer', 'active', now());


-- ── 4. Carpetas ───────────────────────────────────────────────────────────────
INSERT INTO folders (id, org_id, owner_id, name, description, level)
VALUES
  (
    'c0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000001',
    'Documentos Generales',
    'Carpeta raíz para todos los documentos de la organización',
    1
  ),
  (
    'c0000000-0000-0000-0000-000000000003',
    'a0000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000001',
    'RRHH',
    'Documentos del departamento de Recursos Humanos',
    1
  );

-- Subcarpeta de Documentos Generales (nivel 2)
INSERT INTO folders (id, org_id, parent_id, owner_id, name, description, level)
VALUES (
  'c0000000-0000-0000-0000-000000000002',
  'a0000000-0000-0000-0000-000000000001',
  'c0000000-0000-0000-0000-000000000001',
  'b0000000-0000-0000-0000-000000000001',
  'Contratos 2026',
  'Contratos del ejercicio 2026',
  2
);


-- ── 5. Etiquetas ──────────────────────────────────────────────────────────────
INSERT INTO labels (id, org_id, created_by, name, color, scope)
VALUES
  (
    'd0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000001',
    'Urgente',
    '#EF4444',
    'org'
  ),
  (
    'd0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000001',
    'Confidencial',
    '#F59E0B',
    'org'
  ),
  (
    'd0000000-0000-0000-0000-000000000003',
    'a0000000-0000-0000-0000-000000000001',
    'b0000000-0000-0000-0000-000000000002',
    'Revisado',
    '#10B981',
    'org'
  );


-- ── 6. Documentos ─────────────────────────────────────────────────────────────
INSERT INTO documents (
  id, org_id, folder_id, owner_id,
  title, description, mime_type, extension,
  size, storage_path, status, current_version
)
VALUES
  (
    'e0000000-0000-0000-0000-000000000001',
    'a0000000-0000-0000-0000-000000000001',
    'c0000000-0000-0000-0000-000000000002',  -- Contratos 2026
    'b0000000-0000-0000-0000-000000000001',
    'Contrato_Ejemplo.pdf',
    'Contrato de servicios de ejemplo para pruebas',
    'application/pdf',
    'pdf',
    204800,  -- 200 KB
    'a0000000-0000-0000-0000-000000000001/e0000000-0000-0000-0000-000000000001/v1/Contrato_Ejemplo.pdf',
    'approved',
    1
  ),
  (
    'e0000000-0000-0000-0000-000000000002',
    'a0000000-0000-0000-0000-000000000001',
    'c0000000-0000-0000-0000-000000000003',  -- RRHH
    'b0000000-0000-0000-0000-000000000002',
    'Informe_RRHH.docx',
    'Informe trimestral de RRHH en borrador',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'docx',
    51200,  -- 50 KB
    'a0000000-0000-0000-0000-000000000001/e0000000-0000-0000-0000-000000000002/v1/Informe_RRHH.docx',
    'draft',
    1
  );


-- ── 7. Versiones de documentos ────────────────────────────────────────────────
INSERT INTO document_versions (document_id, version_number, storage_path, size, mime_type, uploaded_by)
VALUES
  (
    'e0000000-0000-0000-0000-000000000001',
    1,
    'a0000000-0000-0000-0000-000000000001/e0000000-0000-0000-0000-000000000001/v1/Contrato_Ejemplo.pdf',
    204800,
    'application/pdf',
    'b0000000-0000-0000-0000-000000000001'
  ),
  (
    'e0000000-0000-0000-0000-000000000002',
    1,
    'a0000000-0000-0000-0000-000000000001/e0000000-0000-0000-0000-000000000002/v1/Informe_RRHH.docx',
    51200,
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'b0000000-0000-0000-0000-000000000002'
  );


-- ── 8. Etiquetas asignadas a documentos ──────────────────────────────────────
INSERT INTO document_labels (document_id, label_id, assigned_by)
VALUES
  -- Contrato_Ejemplo.pdf → Urgente + Revisado
  ('e0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001'),
  ('e0000000-0000-0000-0000-000000000001', 'd0000000-0000-0000-0000-000000000003', 'b0000000-0000-0000-0000-000000000001'),
  -- Informe_RRHH.docx → Confidencial
  ('e0000000-0000-0000-0000-000000000002', 'd0000000-0000-0000-0000-000000000002', 'b0000000-0000-0000-0000-000000000002');


-- ── 9. Permisos de documento ──────────────────────────────────────────────────
-- El viewer tiene permiso explícito de lectura sobre el contrato aprobado
INSERT INTO document_permissions (document_id, user_id, actions, granted_by)
VALUES (
  'e0000000-0000-0000-0000-000000000001',
  'b0000000-0000-0000-0000-000000000003',
  ARRAY['view', 'download'],
  'b0000000-0000-0000-0000-000000000001'
);


-- ── 10. Flujo de aprobación de ejemplo (ya resuelto) ─────────────────────────
INSERT INTO approval_flows (id, document_id, submitted_by, reviewer_id, status, comment, resolved_at)
VALUES (
  'f0000000-0000-0000-0000-000000000001',
  'e0000000-0000-0000-0000-000000000001',
  'b0000000-0000-0000-0000-000000000002',  -- editor lo envió
  'b0000000-0000-0000-0000-000000000001',  -- admin lo revisó
  'approved',
  'Contrato revisado y aprobado para su uso.',
  now()
);

INSERT INTO approval_flow_history (flow_id, action, actor_id, comment)
VALUES
  (
    'f0000000-0000-0000-0000-000000000001',
    'submitted',
    'b0000000-0000-0000-0000-000000000002',
    'Envío para revisión y aprobación.'
  ),
  (
    'f0000000-0000-0000-0000-000000000001',
    'approved',
    'b0000000-0000-0000-0000-000000000001',
    'Contrato revisado y aprobado para su uso.'
  );


-- ── 11. Notificación de ejemplo ───────────────────────────────────────────────
INSERT INTO notifications (user_id, org_id, type, title, body, payload)
VALUES (
  'b0000000-0000-0000-0000-000000000002',
  'a0000000-0000-0000-0000-000000000001',
  'approval_result',
  'Tu documento ha sido aprobado',
  'El documento "Contrato_Ejemplo.pdf" ha sido aprobado por Admin DigestDoc.',
  '{"documentId": "e0000000-0000-0000-0000-000000000001", "flowId": "f0000000-0000-0000-0000-000000000001"}'
);