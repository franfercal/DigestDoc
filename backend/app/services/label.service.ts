// backend/app/services/label.service.ts
import { sql }               from '../db/client.js'
import { requirePermission } from './permission.service.js'
import type {
  CreateLabelDto,
  UpdateLabelDto,
  ListLabelsQuery,
} from '../schemas/label.schema.js'

interface LabelRow {
  id:          string
  orgId:       string
  createdBy:   string
  name:        string
  color:       string
  description: string | null
  scope:       string
  createdAt:   string
}

export async function createLabel(
  orgId: string, dto: CreateLabelDto, userId: string
): Promise<LabelRow> {
  await requirePermission({
    userId, action: 'manage_labels',
    resourceType: 'folder', resourceId: orgId, orgId,
  })

  const result = await sql`
    INSERT INTO labels (org_id, created_by, name, color, description, scope)
    VALUES (${orgId}, ${userId}, ${dto.name}, ${dto.color ?? '#6B7280'}, ${dto.description ?? null}, ${dto.scope ?? 'org'})
    RETURNING *
  `
  return result[0] as LabelRow
}

export async function listLabels(
  orgId: string, userId: string, query: ListLabelsQuery
): Promise<LabelRow[]> {
  const result = await sql`
    SELECT * FROM labels
    WHERE org_id = ${orgId}
      AND (${query.scope  ?? null}::text IS NULL OR scope = ${query.scope  ?? null})
      AND (${query.search ?? null}::text IS NULL OR name ILIKE ${'%' + (query.search ?? '') + '%'})
      AND (scope = 'org' OR created_by = ${userId})
    ORDER BY name ASC
  `
  return result as unknown as LabelRow[]
}

export async function updateLabel(
  orgId: string, labelId: string, dto: UpdateLabelDto, userId: string
): Promise<LabelRow> {
  await requirePermission({
    userId, action: 'manage_labels',
    resourceType: 'folder', resourceId: orgId, orgId,
  })

  const result = await sql`
    UPDATE labels SET
      name        = COALESCE(${dto.name        ?? null}, name),
      color       = COALESCE(${dto.color       ?? null}, color),
      description = COALESCE(${dto.description ?? null}, description)
    WHERE id = ${labelId} AND org_id = ${orgId}
    RETURNING *
  `
  const label = result[0] as LabelRow | undefined
  if (!label) throw Object.assign(new Error('Etiqueta no encontrada.'), { statusCode: 404 })
  return label
}

export async function deleteLabel(
  orgId: string, labelId: string, userId: string
): Promise<void> {
  await requirePermission({
    userId, action: 'manage_labels',
    resourceType: 'folder', resourceId: orgId, orgId,
  })
  await sql`DELETE FROM labels WHERE id = ${labelId} AND org_id = ${orgId}`
}

export async function assignLabel(
  orgId: string, documentId: string, labelId: string, userId: string
): Promise<void> {
  await requirePermission({
    userId, action: 'edit',
    resourceType: 'document', resourceId: documentId, orgId,
  })
  await sql`
    INSERT INTO document_labels (document_id, label_id, assigned_by)
    VALUES (${documentId}, ${labelId}, ${userId})
    ON CONFLICT (document_id, label_id) DO NOTHING
  `
}

export async function removeLabel(
  orgId: string, documentId: string, labelId: string, userId: string
): Promise<void> {
  await requirePermission({
    userId, action: 'edit',
    resourceType: 'document', resourceId: documentId, orgId,
  })
  await sql`
    DELETE FROM document_labels
    WHERE document_id = ${documentId} AND label_id = ${labelId}
  `
}