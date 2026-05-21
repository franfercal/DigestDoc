// backend/app/schemas/organization.schema.ts
import { z } from 'zod/v4'

// Campos reutilizables
const uuidField = (label: string) =>
    z.uuid({ error: `${label} debe ser un UUID válido` })

// Validar IDs que vienen en los parámetros de la URL
const slugField = z
  .string()
  .min(3, { error: 'El slug debe tener al menos 3 caracteres' })
  .max(100, { error: 'El slug no puede superar 100 caracteres' })
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    { error: 'El slug solo puede contener letras minúsculas, números y guiones' }
  )
  .optional()

// Crear organización | POST /api/organizations | Body esperado: { name, slug?, plan?, settings? }

export const createOrganizationSchema = z.object({
  name: z
    .string({ error: 'El nombre es obligatorio' })
    .min(2,   { error: 'El nombre debe tener al menos 2 caracteres' })
    .max(255, { error: 'El nombre no puede superar 255 caracteres' })
    .trim(),

  slug: slugField,

  plan: z
    .enum(['free', 'basic', 'enterprise', 'full_version'], {
      error: 'El plan debe ser: free, basic, enterprise o full_version',
    })
    .optional(),

  settings: z
    .object({
      maxStorageGB:       z.number().int().positive().optional(),
      allowExternalShare: z.boolean().optional(),
    })
    .optional()
    .default({}),
})

export type CreateOrganizationDto = z.infer<typeof createOrganizationSchema>

// Actualizar organización  | PATCH /api/organizations/:orgId | Body esperado: cualquier subconjunto de los campos de createOrganizationSchema

export const updateOrganizationSchema = createOrganizationSchema
  .partial() // convierte TODOS los campos en opcionales automáticamente.
  .refine(
    (data) => Object.keys(data).length > 0,
    { message: 'Debes enviar al menos un campo para actualizar' }
  )

export type UpdateOrganizationDto = z.infer<typeof updateOrganizationSchema>

//Parámetros de URL 

export const orgParamsSchema = z.object({
  orgId: uuidField('El ID de la organización'),
})

export type OrgParams = z.infer<typeof orgParamsSchema>

// Query params para listar organizaciones

export const listOrganizationsSchema = z.object({
  page: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 1))
    .pipe(z.number().int().min(1, { error: 'La página debe ser mayor que 0' })),

  limit: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : 20))
    .pipe(z.number().int().min(1).max(100, { error: 'El límite máximo es 100' })),

  plan: z
    .enum(['free', 'basic', 'enterprise', 'full_version'])
    .optional(),

  search: z
    .string()
    .max(100, { error: 'La búsqueda no puede superar 100 caracteres' })
    .trim()
    .optional(),
})

export type ListOrganizationsQuery = z.infer<typeof listOrganizationsSchema>

// Invitar usuario a una organización | POST /api/organizations/:orgId/members | Body esperado: { email, role }

export const inviteMemberSchema = z.object({
  email: z
    .string({ error: 'El email es obligatorio' })
    .min(1, { error: 'El email es obligatorio' })
    .email({ error: 'El formato del email no es válido' })
    .toLowerCase()
    .trim(),

  role: z.enum(
    ['admin', 'manager', 'editor', 'viewer'],
    { error: 'El rol debe ser: admin, manager, editor o viewer' }
  ),
})

export type InviteMemberDto = z.infer<typeof inviteMemberSchema>

// Cambiar rol de un miembro | PATCH /api/organizations/:orgId/members/:userId | Body esperado: { role }

export const updateMemberRoleSchema = z.object({
  role: z.enum(
    ['admin', 'manager', 'editor', 'viewer'],
    { error: 'El rol debe ser: admin, manager, editor o viewer' }
  ),
})

export type UpdateMemberRoleDto = z.infer<typeof updateMemberRoleSchema>