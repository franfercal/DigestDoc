// backend/app/schemas/permission.schema.ts
import { z } from 'zod/v4'

// Campos reutilizables 

const uuidField = (label: string) =>
  z.uuid({ error: `${label} debe ser un UUID válido` })

const documentActions = z.enum([
  'view', 'download', 'edit', 'delete',
  'share', 'manage_permissions', 'upload_version',
])

const folderActions = z.enum([
  'view', 'create_document', 'edit', 'delete',
  'manage_permissions', 'create_subfolder',
])


const orgActions = z.enum([
  'manage_users', 'view_audit', 'manage_labels',
  'manage_org_settings', 'manage_approval_flows',
])

// Permisos de documento | POST /api/organizations/:orgId/documents/:documentId/permissions | Body esperado: { userId, actions }

export const grantDocumentPermissionSchema = z.object({
  userId: uuidField('El ID del usuario'),

  actions: z
    .array(documentActions, { error: 'actions debe ser un array' })
    .min(1, { error: 'Debes especificar al menos una acción' }),

  expiresAt: z
    .string()
    .datetime({ error: 'La fecha de caducidad debe ser una fecha ISO válida' })
    .transform((val) => new Date(val))
    .refine(
      (date) => date > new Date(),
      { message: 'La fecha de caducidad debe ser en el futuro' }
    )
    .optional(),
})

export type GrantDocumentPermissionDto = z.infer<typeof grantDocumentPermissionSchema>

// Permisos de carpeta | POST /api/organizations/:orgId/folders/:folderId/permissions | Body esperado: { userId, actions, expiresAt? }

export const grantFolderPermissionSchema = z.object({
  userId: uuidField('El ID del usuario'),

  actions: z
    .array(folderActions, { error: 'actions debe ser un array' })
    .min(1, { error: 'Debes especificar al menos una acción' }),

  expiresAt: z
    .string()
    .datetime({ error: 'La fecha de caducidad debe ser una fecha ISO válida' })
    .transform((val) => new Date(val))
    .refine(
      (date) => date > new Date(),
      { message: 'La fecha de caducidad debe ser en el futuro' }
    )
    .optional(),
})

export type GrantFolderPermissionDto = z.infer<typeof grantFolderPermissionSchema>

// Permisos de organización | POST /api/organizations/:orgId/permissions | Body esperado: { userId, actions, expiresAt? }

export const grantOrgPermissionSchema = z.object({
  userId: uuidField('El ID del usuario'),

  actions: z
    .array(orgActions, { error: 'actions debe ser un array' })
    .min(1, { error: 'Debes especificar al menos una acción' }),

  expiresAt: z
    .string()
    .datetime({ error: 'La fecha de caducidad debe ser una fecha ISO válida' })
    .transform((val) => new Date(val))
    .refine(
      (date) => date > new Date(),
      { message: 'La fecha de caducidad debe ser en el futuro' }
    )
    .optional(),
})

export type GrantOrgPermissionDto = z.infer<typeof grantOrgPermissionSchema>

//  Conjuntos de permisos personalizados | POST /api/organizations/:orgId/permission-sets | Body esperado: { name, actions, description? }

export const createPermissionSetSchema = z.object({
  name: z
    .string({ error: 'El nombre es obligatorio' })
    .min(1,   { error: 'El nombre no puede estar vacío' })
    .max(100, { error: 'El nombre no puede superar 100 caracteres' })
    .trim(),

  description: z
    .string()
    .max(300, { error: 'La descripción no puede superar 300 caracteres' })
    .trim()
    .optional(),

  actions: z
    .array(
      z.union([documentActions, folderActions, orgActions]),
      { error: 'actions debe ser un array' }
    )
    .min(1, { error: 'Debes especificar al menos una acción' }),
})

export type CreatePermissionSetDto = z.infer<typeof createPermissionSetSchema>

//  Asignar conjunto de permisos a un recurso | POST /api/organizations/:orgId/permission-sets/:setId/grants | Body esperado: { userId, resourceType, resourceId, expiresAt? }

export const grantPermissionSetSchema = z.object({
  userId: uuidField('El ID del usuario'),

  resourceType: z.enum(
    ['document', 'folder', 'library'],
    { error: 'El tipo de recurso debe ser: document, folder o library' }
  ),

  resourceId: uuidField('El ID del recurso'),

  expiresAt: z
    .string()
    .datetime({ error: 'La fecha de caducidad debe ser una fecha ISO válida' })
    .transform((val) => new Date(val))
    .refine(
      (date) => date > new Date(),
      { message: 'La fecha de caducidad debe ser en el futuro' }
    )
    .optional(),
})

export type GrantPermissionSetDto = z.infer<typeof grantPermissionSetSchema>

// Parámetros de URL 

export const permissionParamsSchema = z.object({
  orgId:  uuidField('El ID de la organización'),
  userId: uuidField('El ID del usuario'),
})

export type PermissionParams = z.infer<typeof permissionParamsSchema>