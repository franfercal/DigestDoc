// backend/app/services/permissions.service.ts

import { sql }   from '../db/client.js'
import {
  getCachedPermission,
  setCachedPermission,
  invalidatePermissionCache,
} from '../config/redis.js'

// Tipos

type ResourceType = 'document' | 'folder' | 'library'

type Action =
  // Acciones de documento
  | 'view' | 'download' | 'edit' | 'delete'
  | 'share' | 'manage_permissions' | 'upload_version'
  // Acciones de carpeta
  | 'create_document' | 'create_subfolder'
  // Acciones de organización
  | 'manage_users' | 'view_audit' | 'manage_labels'
  | 'manage_org_settings' | 'manage_approval_flows'

interface CheckPermissionArgs {
  userId:       string
  action:       Action
  resourceType: ResourceType
  resourceId:   string
  orgId:        string
}

interface PermissionResult {
  allowed:         boolean
  resolutionLevel: string  // qué nivel del RBAC tomó la decisión
}

// Políticas por defecto según rol

const ROLES_DEFAULT_POLICIES: Record<string, Action[]> = {
  owner: [
    'view', 'download', 'edit', 'delete', 'share',
    'manage_permissions', 'upload_version',
    'create_document', 'create_subfolder',
    'manage_users', 'view_audit', 'manage_labels',
    'manage_org_settings', 'manage_approval_flows',
  ],
  admin: [
    'view', 'download', 'edit', 'delete', 'share',
    'manage_permissions', 'upload_version',
    'create_document', 'create_subfolder',
    'manage_users', 'view_audit', 'manage_labels',
    'manage_approval_flows',
  ],
  manager: [
    'view', 'download', 'edit', 'share',
    'upload_version', 'create_document', 'create_subfolder',
    'manage_labels', 'manage_approval_flows',
  ],
  editor: [
    'view', 'download', 'edit',
    'upload_version', 'create_document',
  ],
  viewer: [
    'view', 'download',
  ],
}

// checkPermission

export async function checkPermission(
  args: CheckPermissionArgs
): Promise<PermissionResult> {
  const { userId, action, resourceType, resourceId, orgId } = args

  // Caché Redis 

  const cached = await getCachedPermission(userId, resourceType, resourceId, action)
  if (cached !== null) {
    return {
      allowed:         cached,
      resolutionLevel: 'cache',
    }
  }

  // Paso 1: Superadmin
  const superadminResult = await sql`
    SELECT is_superadmin FROM users
    WHERE id = ${userId} AND is_active = true
    LIMIT 1
  `
  const user = superadminResult[0] as { isSuperadmin: boolean } | undefined

  if (!user) {
    return buildResult(false, 'user_not_found', args)
  }

  if (user.isSuperadmin) {
    return buildResult(true, 'superadmin', args)
  }

  // Paso 2: Permisos explícitos sobre el recurso 

  const explicitResult = await checkExplicitPermission(
    userId, action, resourceType, resourceId
  )
  if (explicitResult !== null) {
    return buildResult(explicitResult, 'explicit_permission', args)
  }

  // Paso 3: Permisos heredados de la carpeta

  if (resourceType === 'document') {
    const folderResult = await checkFolderInheritedPermission(
      userId, action, resourceId
    )
    if (folderResult !== null) {
      return buildResult(folderResult, 'folder_inheritance', args)
    }
  }

  // Paso 4: Rol por defecto de la organización

  const roleResult = await sql`
    SELECT role FROM user_organizations
    WHERE user_id = ${userId}
      AND org_id  = ${orgId}
      AND status  = 'active'
    LIMIT 1
  `
  const membership = roleResult[0] as { role: string } | undefined

  if (!membership) {
    return buildResult(false, 'not_member', args)
  }

  const allowedActions = ROLES_DEFAULT_POLICIES[membership.role] ?? []
  const allowed = allowedActions.includes(action)

  return buildResult(allowed, `role:${membership.role}`, args)
}

// checkExplicitPermission

async function checkExplicitPermission(
  userId:       string,
  action:       Action,
  resourceType: ResourceType,
  resourceId:   string
): Promise<boolean | null> {

  if (resourceType === 'document') {
    const result = await sql`
      SELECT actions FROM document_permissions
      WHERE document_id = ${resourceId}
        AND user_id     = ${userId}
        AND (expires_at IS NULL OR expires_at > now())
      LIMIT 1
    `
    const perm = result[0] as { actions: string[] } | undefined
    if (perm) return perm.actions.includes(action)
  }

  if (resourceType === 'folder') {
    const result = await sql`
      SELECT actions FROM folder_permissions
      WHERE folder_id = ${resourceId}
        AND user_id   = ${userId}
        AND (expires_at IS NULL OR expires_at > now())
      LIMIT 1
    `
    const perm = result[0] as { actions: string[] } | undefined
    if (perm) return perm.actions.includes(action)
  }

  const customResult = await sql`
    SELECT cps.actions
    FROM custom_permission_grants cpg
    JOIN custom_permission_sets cps ON cps.id = cpg.permission_set_id
    WHERE cpg.user_id       = ${userId}
      AND cpg.resource_type = ${resourceType}
      AND cpg.resource_id   = ${resourceId}
      AND (cpg.expires_at IS NULL OR cpg.expires_at > now())
    LIMIT 1
  `
  const custom = customResult[0] as { actions: string[] } | undefined
  if (custom) return custom.actions.includes(action)

  return null
}

// checkFolderInheritedPermission

async function checkFolderInheritedPermission(
  userId:     string,
  action:     Action,
  documentId: string
): Promise<boolean | null> {

  const docResult = await sql`
    SELECT folder_id FROM documents
    WHERE id = ${documentId}
    LIMIT 1
  `
  const doc = docResult[0] as { folderId: string | null } | undefined

  if (!doc?.folderId) return null

  const permResult = await sql`
    SELECT actions FROM folder_permissions
    WHERE folder_id = ${doc.folderId}
      AND user_id   = ${userId}
      AND (expires_at IS NULL OR expires_at > now())
    LIMIT 1
  `
  const perm = permResult[0] as { actions: string[] } | undefined
  if (perm) return perm.actions.includes(action)

  return null
}

// buildResult

async function buildResult(
  allowed:         boolean,
  resolutionLevel: string,
  args:            CheckPermissionArgs
): Promise<PermissionResult> {

  const { userId, action, resourceType, resourceId, orgId } = args

  await setCachedPermission(userId, resourceType, resourceId, action, allowed)

  logAudit({
    orgId,
    userId,
    action,
    resourceType,
    resourceId,
    allowed,
    resolutionLevel,
  }).catch(() => {
  })

  return { allowed, resolutionLevel }
}

// logAudit

async function logAudit(data: {
  orgId:           string
  userId:          string
  action:          string
  resourceType:    string
  resourceId:      string
  allowed:         boolean
  resolutionLevel: string
}): Promise<void> {
  await sql`
    INSERT INTO audit_logs (
      org_id, user_id, action,
      resource_type, resource_id,
      result, resolution_level
    ) VALUES (
      ${data.orgId},
      ${data.userId},
      ${data.action},
      ${data.resourceType},
      ${data.resourceId},
      ${data.allowed ? 'allowed' : 'denied'},
      ${data.resolutionLevel}
    )
  `
}

// requirePermission

export async function requirePermission(
  args: CheckPermissionArgs
): Promise<void> {
  const { allowed, resolutionLevel } = await checkPermission(args)

  if (!allowed) {
    throw Object.assign(
      new Error(
        `No tienes permiso para realizar la acción '${args.action}' ` +
        `sobre este ${args.resourceType}.`
      ),
      { statusCode: 403, resolutionLevel }
    )
  }
}

// invalidateUserPermissions

export async function invalidateUserPermissions(userId: string): Promise<void> {
  await invalidatePermissionCache(userId)
}