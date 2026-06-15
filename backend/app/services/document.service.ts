// backend/app/services/document.service.ts
import { sql }               from '../db/client.js'
import { requirePermission } from './permission.service.js'
import type {
  CreateDocumentDto,
  UpdateDocumentDto,
  ChangeDocumentStatusDto,
  UploadVersionDto,
  ListDocumentsQuery,
} from '../schemas/document.schema.js'

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface DocumentRow {
  id:             string
  orgId:          string
  folderId:       string | null
  ownerId:        string
  title:          string
  description:    string | null
  mimeType:       string | null
  extension:      string | null
  size:           number | null
  storagePath:    string | null
  status:         string
  expiresAt:      string | null
  thumbnailPath:  string | null
  previewPath:    string | null
  currentVersion: number
  createdAt:      string
  updatedAt:      string
}

// Transiciones de estado válidas
// Un documento solo puede pasar de ciertos estados a otros.
const VALID_TRANSITIONS: Record<string, string[]> = {
  draft:     ['in_review', 'deleted'],
  in_review: ['approved', 'rejected', 'draft'],
  approved:  ['expired', 'deleted'],
  rejected:  ['draft', 'deleted'],
  expired:   ['deleted'],
  deleted:   [],
}

// ─── Crear documento (metadatos) ──────────────────────────────────────────────

export async function createDocument(
  orgId:  string,
  dto:    CreateDocumentDto,
  userId: string
): Promise<DocumentRow> {

  // Si tiene carpeta, verificar permiso en ella
  if (dto.folderId) {
    await requirePermission({
      userId, action: 'create_document',
      resourceType: 'folder', resourceId: dto.folderId, orgId,
    })
  } else {
    await requirePermission({
      userId, action: 'create_document',
      resourceType: 'folder', resourceId: orgId, orgId,
    })
  }

  const result = await sql`
    INSERT INTO documents (org_id, folder_id, owner_id, title, description, expires_at)
    VALUES (
      ${orgId},
      ${dto.folderId    ?? null},
      ${userId},
      ${dto.title},
      ${dto.description ?? null},
      ${dto.expiresAt   ?? null}
    )
    RETURNING *
  `
  return result[0] as DocumentRow
}

// ─── Obtener documento ────────────────────────────────────────────────────────

export async function getDocument(
  documentId: string,
  orgId:      string,
  userId:     string
): Promise<DocumentRow> {

  await requirePermission({
    userId, action: 'view',
    resourceType: 'document', resourceId: documentId, orgId,
  })

  const result = await sql`
    SELECT * FROM documents
    WHERE id = ${documentId} AND org_id = ${orgId} AND status != 'deleted'
    LIMIT 1
  `
  const doc = result[0] as DocumentRow | undefined
  if (!doc) {
    throw Object.assign(new Error('Documento no encontrado.'), { statusCode: 404 })
  }

  return doc
}

// ─── Listar documentos ────────────────────────────────────────────────────────

export async function listDocuments(
  orgId:  string,
  userId: string,
  query:  ListDocumentsQuery
): Promise<{ data: DocumentRow[]; total: number }> {
  void userId

  const offset = (query.page - 1) * query.limit

  // expiresWithin: documentos que caducan en los próximos N días
  const expiresWithinClause = query.expiresWithin
    ? `AND expires_at <= now() + interval '${query.expiresWithin} days'`
    : ''

  const data = await sql`
    SELECT * FROM documents
    WHERE org_id = ${orgId}
      AND status != 'deleted'
      AND (${query.folderId ?? null}::uuid IS NULL OR folder_id = ${query.folderId ?? null})
      AND (${query.status   ?? null}::text IS NULL OR status    = ${query.status   ?? null})
      AND (${query.search   ?? null}::text IS NULL OR title ILIKE ${'%' + (query.search ?? '') + '%'})
      ${sql.unsafe(expiresWithinClause)}
    ORDER BY ${sql.unsafe(query.sortBy)} ${sql.unsafe(query.sortOrder)}
    LIMIT ${query.limit}
    OFFSET ${offset}
  ` as DocumentRow[]

  const countResult = await sql`
    SELECT COUNT(*) as total FROM documents
    WHERE org_id = ${orgId}
      AND status != 'deleted'
      AND (${query.folderId ?? null}::uuid IS NULL OR folder_id = ${query.folderId ?? null})
      AND (${query.status   ?? null}::text IS NULL OR status    = ${query.status   ?? null})
      AND (${query.search   ?? null}::text IS NULL OR title ILIKE ${'%' + (query.search ?? '') + '%'})
      ${sql.unsafe(expiresWithinClause)}
  `
  const total = Number((countResult[0] as { total: string }).total)

  return { data, total }
}

// ─── Actualizar metadatos ─────────────────────────────────────────────────────

export async function updateDocument(
  documentId: string,
  orgId:      string,
  dto:        UpdateDocumentDto,
  userId:     string
): Promise<DocumentRow> {

  await requirePermission({
    userId, action: 'edit',
    resourceType: 'document', resourceId: documentId, orgId,
  })

  const result = await sql`
    UPDATE documents SET
      title       = COALESCE(${dto.title       ?? null}, title),
      description = COALESCE(${dto.description ?? null}, description),
      folder_id   = COALESCE(${dto.folderId    ?? null}::uuid, folder_id),
      expires_at  = COALESCE(${dto.expiresAt   ?? null}, expires_at),
      updated_at  = now()
    WHERE id = ${documentId} AND org_id = ${orgId}
    RETURNING *
  `
  const doc = result[0] as DocumentRow | undefined
  if (!doc) {
    throw Object.assign(new Error('Documento no encontrado.'), { statusCode: 404 })
  }

  return doc
}

// ─── Cambiar estado ───────────────────────────────────────────────────────────

export async function changeDocumentStatus(
  documentId: string,
  orgId:      string,
  dto:        ChangeDocumentStatusDto,
  userId:     string
): Promise<DocumentRow> {

  await requirePermission({
    userId, action: 'edit',
    resourceType: 'document', resourceId: documentId, orgId,
  })

  // Obtener estado actual
  const currentResult = await sql`
    SELECT status FROM documents
    WHERE id = ${documentId} AND org_id = ${orgId}
    LIMIT 1
  `
  const current = currentResult[0] as { status: string } | undefined
  if (!current) {
    throw Object.assign(new Error('Documento no encontrado.'), { statusCode: 404 })
  }

  // Verificar transición válida
  const validNext = VALID_TRANSITIONS[current.status] ?? []
  if (!validNext.includes(dto.status)) {
    throw Object.assign(
      new Error(`No se puede pasar de '${current.status}' a '${dto.status}'.`),
      { statusCode: 422 }
    )
  }

  const result = await sql`
    UPDATE documents SET status = ${dto.status}, updated_at = now()
    WHERE id = ${documentId} AND org_id = ${orgId}
    RETURNING *
  `
  return result[0] as DocumentRow
}

// ─── Subir nueva versión ──────────────────────────────────────────────────────

export async function uploadVersion(
  documentId:  string,
  orgId:       string,
  dto:         UploadVersionDto,
  userId:      string,
  fileData: {
    storagePath: string
    size:        number
    mimeType:    string
    extension:   string
  }
): Promise<DocumentRow> {

  await requirePermission({
    userId, action: 'upload_version',
    resourceType: 'document', resourceId: documentId, orgId,
  })

  // Obtener versión actual
  const currentResult = await sql`
    SELECT current_version FROM documents
    WHERE id = ${documentId} AND org_id = ${orgId}
    LIMIT 1
  `
  const current = currentResult[0] as { currentVersion: number } | undefined
  if (!current) {
    throw Object.assign(new Error('Documento no encontrado.'), { statusCode: 404 })
  }

  const newVersion = current.currentVersion + 1

  // Insertar en document_versions
  await sql`
    INSERT INTO document_versions
      (document_id, version_number, storage_path, size, mime_type, uploaded_by, comment)
    VALUES
      (${documentId}, ${newVersion}, ${fileData.storagePath},
       ${fileData.size}, ${fileData.mimeType}, ${userId}, ${dto.comment ?? null})
  `

  // Actualizar el documento con los datos de la nueva versión
  const result = await sql`
    UPDATE documents SET
      current_version = ${newVersion},
      storage_path    = ${fileData.storagePath},
      size            = ${fileData.size},
      mime_type       = ${fileData.mimeType},
      extension       = ${fileData.extension},
      updated_at      = now()
    WHERE id = ${documentId} AND org_id = ${orgId}
    RETURNING *
  `
  return result[0] as DocumentRow
}

// ─── Eliminar documento ───────────────────────────────────────────────────────

export async function deleteDocument(
  documentId: string,
  orgId:      string,
  userId:     string
): Promise<void> {

  await requirePermission({
    userId, action: 'delete',
    resourceType: 'document', resourceId: documentId, orgId,
  })

  // Borrado lógico: cambia el estado a 'deleted'
  // El archivo físico en MinIO se elimina por un worker de limpieza
  await sql`
    UPDATE documents SET status = 'deleted', updated_at = now()
    WHERE id = ${documentId} AND org_id = ${orgId}
  `
}

// ─── Listar versiones ─────────────────────────────────────────────────────────

export async function listVersions(
  documentId: string,
  orgId:      string,
  userId:     string
): Promise<unknown[]> {

  await requirePermission({
    userId, action: 'view',
    resourceType: 'document', resourceId: documentId, orgId,
  })

  const result = await sql`
    SELECT dv.*, u.name as uploaded_by_name
    FROM document_versions dv
    JOIN users u ON u.id = dv.uploaded_by
    WHERE dv.document_id = ${documentId}
    ORDER BY dv.version_number DESC
  `
  return result as unknown[]
}