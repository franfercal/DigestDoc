// backend/app/services/organization.service.ts
import { sql }                from '../db/client.js'
import { requirePermission }  from './permission.service.js'
import { invalidateUserPermissions } from './permission.service.js'
import type {
  CreateOrganizationDto,
  UpdateOrganizationDto,
  InviteMemberDto,
  UpdateMemberRoleDto,
  ListOrganizationsQuery,
} from '../schemas/organization.schema.js'

// ─── Tipos ────────────────────────────────────────────────────────────────────

interface OrgRow {
  id:        string
  name:      string
  slug:      string
  plan:      string | null
  settings:  Record<string, unknown>
  createdAt: string
  updatedAt: string
}

interface MemberRow {
  userId:    string
  name:      string
  email:     string
  role:      string
  status:    string
  joinedAt:  string | null
}

// ─── Crear organización ───────────────────────────────────────────────────────

export async function createOrganization(
  dto:    CreateOrganizationDto,
  userId: string
): Promise<OrgRow> {

  // Insertar la organización
  // El trigger fn_generate_org_slug genera el slug automáticamente
  // si no se proporciona en el dto.
  const result = await sql`
    INSERT INTO organizations (name, slug, plan, settings)
    VALUES (
      ${dto.name},
      ${dto.slug ?? ''},
      ${dto.plan ?? null},
      ${JSON.stringify(dto.settings ?? {})}
    )
    RETURNING id, name, slug, plan, settings, created_at, updated_at
  `
  const org = result[0] as OrgRow

  // Asignar al creador como owner de la organización
  await sql`
    INSERT INTO user_organizations (user_id, org_id, role, status, joined_at)
    VALUES (${userId}, ${org.id}, 'owner', 'active', now())
  `

  return org
}

// ─── Obtener organización ─────────────────────────────────────────────────────

export async function getOrganization(
  orgId:  string,
  userId: string
): Promise<OrgRow> {

  await requirePermission({
    userId, action: 'view', resourceType: 'folder',
    resourceId: orgId, orgId,
  })

  const result = await sql`
    SELECT id, name, slug, plan, settings, created_at, updated_at
    FROM organizations
    WHERE id = ${orgId}
    LIMIT 1
  `
  const org = result[0] as OrgRow | undefined
  if (!org) {
    throw Object.assign(new Error('Organización no encontrada.'), { statusCode: 404 })
  }

  return org
}

// ─── Listar organizaciones ────────────────────────────────────────────────────
// Solo superadmin puede listar todas las organizaciones.
// Los usuarios normales solo ven las suyas — eso se gestiona en la ruta.

export async function listOrganizations(
  query: ListOrganizationsQuery
): Promise<{ data: OrgRow[]; total: number }> {

  const offset = (query.page - 1) * query.limit

  const data = await sql`
    SELECT id, name, slug, plan, settings, created_at, updated_at
    FROM organizations
    WHERE (${query.plan ?? null}::text IS NULL OR plan::text = ${query.plan ?? null})
      AND (${query.search ?? null}::text IS NULL OR name ILIKE ${'%' + (query.search ?? '') + '%'})
    ORDER BY created_at DESC
    LIMIT ${query.limit}
    OFFSET ${offset}
  ` as OrgRow[]

  const countResult = await sql`
    SELECT COUNT(*) as total FROM organizations
    WHERE (${query.plan ?? null}::text IS NULL OR plan::text = ${query.plan ?? null})
      AND (${query.search ?? null}::text IS NULL OR name ILIKE ${'%' + (query.search ?? '') + '%'})
  `
  const total = Number((countResult[0] as { total: string }).total)

  return { data, total }
}

// ─── Listar organizaciones del usuario ────────────────────────────────────────

export async function listUserOrganizations(userId: string): Promise<OrgRow[]> {
  const result = await sql`
    SELECT o.id, o.name, o.slug, o.plan, o.settings, o.created_at, o.updated_at,
           uo.role, uo.status
    FROM organizations o
    JOIN user_organizations uo ON uo.org_id = o.id
    WHERE uo.user_id = ${userId}
      AND uo.status  = 'active'
    ORDER BY uo.joined_at ASC
  `
  return result as unknown as OrgRow[]
}

// ─── Actualizar organización ──────────────────────────────────────────────────

export async function updateOrganization(
  orgId:  string,
  dto:    UpdateOrganizationDto,
  userId: string
): Promise<OrgRow> {

  await requirePermission({
    userId, action: 'manage_org_settings',
    resourceType: 'folder', resourceId: orgId, orgId,
  })

  const result = await sql`
    UPDATE organizations
    SET
      name     = COALESCE(${dto.name     ?? null}, name),
      slug     = COALESCE(${dto.slug     ?? null}, slug),
      plan     = COALESCE(${dto.plan     ?? null}::plan_type, plan),
      settings = COALESCE(${dto.settings ? JSON.stringify(dto.settings) : null}::jsonb, settings),
      updated_at = now()
    WHERE id = ${orgId}
    RETURNING id, name, slug, plan, settings, created_at, updated_at
  `
  const org = result[0] as OrgRow | undefined
  if (!org) {
    throw Object.assign(new Error('Organización no encontrada.'), { statusCode: 404 })
  }

  return org
}

// ─── Listar miembros ──────────────────────────────────────────────────────────

export async function listMembers(
  orgId:  string,
  userId: string
): Promise<MemberRow[]> {

  await requirePermission({
    userId, action: 'view',
    resourceType: 'folder', resourceId: orgId, orgId,
  })

  const result = await sql`
    SELECT
      u.id    AS user_id,
      u.name,
      u.email,
      uo.role,
      uo.status,
      uo.joined_at
    FROM user_organizations uo
    JOIN users u ON u.id = uo.user_id
    WHERE uo.org_id = ${orgId}
    ORDER BY uo.created_at ASC
  `
  return result as unknown as MemberRow[];
}

// ─── Invitar miembro ──────────────────────────────────────────────────────────

export async function inviteMember(
  orgId:  string,
  dto:    InviteMemberDto,
  userId: string
): Promise<void> {

  await requirePermission({
    userId, action: 'manage_users',
    resourceType: 'folder', resourceId: orgId, orgId,
  })

  // Buscar el usuario por email
  const userResult = await sql`
    SELECT id FROM users WHERE email = ${dto.email} LIMIT 1
  `
  const invitedUser = userResult[0] as { id: string } | undefined

  if (!invitedUser) {
    throw Object.assign(
      new Error('No existe ninguna cuenta con ese email.'),
      { statusCode: 404 }
    )
  }

  // Comprobar que no es ya miembro
  const existingResult = await sql`
    SELECT id FROM user_organizations
    WHERE user_id = ${invitedUser.id} AND org_id = ${orgId}
    LIMIT 1
  `
  const existing = existingResult[0] as { id: string } | undefined
  if (existing) {
    throw Object.assign(
      new Error('Este usuario ya es miembro de la organización.'),
      { statusCode: 409 }
    )
  }

  await sql`
    INSERT INTO user_organizations (user_id, org_id, role, status, invited_by)
    VALUES (${invitedUser.id}, ${orgId}, ${dto.role}, 'invited', ${userId})
  `
}

// ─── Cambiar rol de miembro ───────────────────────────────────────────────────

export async function updateMemberRole(
  orgId:        string,
  targetUserId: string,
  dto:          UpdateMemberRoleDto,
  userId:       string
): Promise<void> {

  await requirePermission({
    userId, action: 'manage_users',
    resourceType: 'folder', resourceId: orgId, orgId,
  })

  const result = await sql`
    UPDATE user_organizations
    SET role = ${dto.role}
    WHERE user_id = ${targetUserId} AND org_id = ${orgId}
    RETURNING id
  `
  const updated = result[0] as { id: string } | undefined
  if (!updated) {
    throw Object.assign(
      new Error('Miembro no encontrado en esta organización.'),
      { statusCode: 404 }
    )
  }

  // Invalidar caché de permisos del usuario afectado
  // porque su rol ha cambiado
  await invalidateUserPermissions(targetUserId)
}

// ─── Eliminar miembro ─────────────────────────────────────────────────────────

export async function removeMember(
  orgId:        string,
  targetUserId: string,
  userId:       string
): Promise<void> {

  await requirePermission({
    userId, action: 'manage_users',
    resourceType: 'folder', resourceId: orgId, orgId,
  })

  // No se puede eliminar al owner
  const ownerResult = await sql`
    SELECT id FROM user_organizations
    WHERE user_id = ${targetUserId}
      AND org_id  = ${orgId}
      AND role    = 'owner'
    LIMIT 1
  `
  const isOwner = ownerResult[0] as { id: string } | undefined
  if (isOwner) {
    throw Object.assign(
      new Error('No se puede eliminar al propietario de la organización.'),
      { statusCode: 403 }
    )
  }

  await sql`
    DELETE FROM user_organizations
    WHERE user_id = ${targetUserId} AND org_id = ${orgId}
  `

  await invalidateUserPermissions(targetUserId)
}