// backend/app/services/folder.service.ts
import { sql }              from '../db/client.js'
import { requirePermission } from './permission.service.js'
import type {
  CreateFolderDto,
  UpdateFolderDto,
  MoveFolderDto,
  ListFoldersQuery,
} from '../schemas/folder.schema.js'

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface FolderRow {
  id:          string
  orgId:       string
  parentId:    string | null
  ownerId:     string
  name:        string
  description: string | null
  icon:        string | null
  color:       string | null
  level:       number
  createdAt:   string
  updatedAt:   string
}

// ─── Crear carpeta ────────────────────────────────────────────────────────────

export async function createFolder(
  orgId:  string,
  dto:    CreateFolderDto,
  userId: string
): Promise<FolderRow> {

  let level = 1

  if (dto.parentId) {
    // Verificar que la carpeta padre existe y calcular el nivel
    const parentResult = await sql`
      SELECT level FROM folders
      WHERE id = ${dto.parentId} AND org_id = ${orgId}
      LIMIT 1
    `
    const parent = parentResult[0] as { level: number } | undefined
    if (!parent) {
      throw Object.assign(
        new Error('La carpeta padre no existe.'),
        { statusCode: 404 }
      )
    }

    if (parent.level >= 8) {
      throw Object.assign(
        new Error('No se puede crear una subcarpeta: nivel máximo (8) alcanzado.'),
        { statusCode: 422 }
      )
    }

    level = parent.level + 1

    // Verificar permiso en la carpeta padre
    await requirePermission({
      userId, action: 'create_subfolder',
      resourceType: 'folder', resourceId: dto.parentId, orgId,
    })
  } else {
    // Crear en raíz — necesita permiso de crear carpeta en la org
    await requirePermission({
      userId, action: 'create_subfolder',
      resourceType: 'folder', resourceId: orgId, orgId,
    })
  }

  const result = await sql`
    INSERT INTO folders (org_id, parent_id, owner_id, name, description, icon, color, level)
    VALUES (
      ${orgId},
      ${dto.parentId ?? null},
      ${userId},
      ${dto.name},
      ${dto.description ?? null},
      ${dto.icon        ?? null},
      ${dto.color       ?? null},
      ${level}
    )
    RETURNING id, org_id, parent_id, owner_id, name, description, icon, color, level, created_at, updated_at
  `
  return result[0] as FolderRow
}

// ─── Obtener carpeta ──────────────────────────────────────────────────────────

export async function getFolder(
  folderId: string,
  orgId:    string,
  userId:   string
): Promise<FolderRow> {

  await requirePermission({
    userId, action: 'view',
    resourceType: 'folder', resourceId: folderId, orgId,
  })

  const result = await sql`
    SELECT id, org_id, parent_id, owner_id, name, description, icon, color, level, created_at, updated_at
    FROM folders
    WHERE id = ${folderId} AND org_id = ${orgId}
    LIMIT 1
  `
  const folder = result[0] as FolderRow | undefined
  if (!folder) {
    throw Object.assign(new Error('Carpeta no encontrada.'), { statusCode: 404 })
  }

  return folder
}

// ─── Listar carpetas ──────────────────────────────────────────────────────────

export async function listFolders(
  orgId:  string,
  userId: string,
  query:  ListFoldersQuery
): Promise<FolderRow[]> {
  void userId

  const result = await sql`
    SELECT id, org_id, parent_id, owner_id, name, description, icon, color, level, created_at, updated_at
    FROM folders
    WHERE org_id = ${orgId}
      AND (${query.parentId ?? null}::uuid IS NULL OR parent_id = ${query.parentId ?? null})
      AND (${query.level ?? null}::int IS NULL OR level = ${query.level ?? null})
      AND (${query.search ?? null}::text IS NULL OR name ILIKE ${'%' + (query.search ?? '') + '%'} OR description ILIKE ${'%' + (query.search ?? '') + '%'})
    ORDER BY level ASC, name ASC
  ` as FolderRow[]

  return result
}

// ─── Actualizar carpeta ───────────────────────────────────────────────────────

export async function updateFolder(
  folderId: string,
  orgId:    string,
  dto:      UpdateFolderDto,
  userId:   string
): Promise<FolderRow> {

  await requirePermission({
    userId, action: 'edit',
    resourceType: 'folder', resourceId: folderId, orgId,
  })

  const result = await sql`
    UPDATE folders SET
      name        = COALESCE(${dto.name        ?? null}, name),
      description = COALESCE(${dto.description ?? null}, description),
      icon        = COALESCE(${dto.icon        ?? null}, icon),
      color       = COALESCE(${dto.color       ?? null}, color),
      updated_at  = now()
    WHERE id = ${folderId} AND org_id = ${orgId}
    RETURNING id, org_id, parent_id, owner_id, name, description, icon, color, level, created_at, updated_at
  `
  const folder = result[0] as FolderRow | undefined
  if (!folder) {
    throw Object.assign(new Error('Carpeta no encontrada.'), { statusCode: 404 })
  }

  return folder
}

// ─── Mover carpeta ────────────────────────────────────────────────────────────

export async function moveFolder(
  folderId: string,
  orgId:    string,
  dto:      MoveFolderDto,
  userId:   string
): Promise<FolderRow> {

  await requirePermission({
    userId, action: 'edit',
    resourceType: 'folder', resourceId: folderId, orgId,
  })

  // Calcular el nuevo nivel
  let newLevel = 1
  if (dto.parentId) {
    // Evitar ciclos: la carpeta destino no puede ser descendiente de la actual
    const cycleResult = await sql`
      WITH RECURSIVE descendants AS (
        SELECT id FROM folders WHERE id = ${folderId}
        UNION ALL
        SELECT f.id FROM folders f
        JOIN descendants d ON f.parent_id = d.id
      )
      SELECT id FROM descendants WHERE id = ${dto.parentId}
    `
    if ((cycleResult as unknown[]).length > 0) {
      throw Object.assign(
        new Error('No se puede mover una carpeta dentro de sí misma.'),
        { statusCode: 422 }
      )
    }

    const parentResult = await sql`
      SELECT level FROM folders WHERE id = ${dto.parentId} AND org_id = ${orgId} LIMIT 1
    `
    const parent = parentResult[0] as { level: number } | undefined
    if (!parent) {
      throw Object.assign(new Error('Carpeta destino no encontrada.'), { statusCode: 404 })
    }

    if (parent.level >= 8) {
      throw Object.assign(
        new Error('No se puede mover: nivel máximo (8) alcanzado.'),
        { statusCode: 422 }
      )
    }
    newLevel = parent.level + 1
  }

  const result = await sql`
    UPDATE folders SET
      parent_id  = ${dto.parentId ?? null},
      level      = ${newLevel},
      updated_at = now()
    WHERE id = ${folderId} AND org_id = ${orgId}
    RETURNING id, org_id, parent_id, owner_id, name, description, icon, color, level, created_at, updated_at
  `
  return result[0] as FolderRow
}

// ─── Eliminar carpeta ─────────────────────────────────────────────────────────

export async function deleteFolder(
  folderId: string,
  orgId:    string,
  userId:   string
): Promise<void> {

  await requirePermission({
    userId, action: 'delete',
    resourceType: 'folder', resourceId: folderId, orgId,
  })

  // ON DELETE CASCADE en la BD elimina subcarpetas y desvincula documentos
  await sql`
    DELETE FROM folders WHERE id = ${folderId} AND org_id = ${orgId}
  `
}