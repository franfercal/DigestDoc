// backend/app/schemas/folder.schema.ts
import { z } from 'zod/v4'

// Campos reutilizables

const uuidField = (label: string) =>
  z.uuid({ error: `${label} debe ser un UUID válido` })

const colorField = z
  .string()
  .regex(
    /^#[0-9A-Fa-f]{6}$/,
    { error: 'El color debe ser un hexadecimal válido, ej: #3B82F6' }
  )
  .optional()
// Valida que el color sea un hex de 6 dígitos y #

// Crear carpeta | POST /api/organizations/:orgId/folders | Body esperado: { name, parentId?, description?, icon?, color? }

export const createFolderSchema = z.object({
  name: z
    .string({ error: 'El nombre es obligatorio' })
    .min(1,   { error: 'El nombre no puede estar vacío' })
    .max(255, { error: 'El nombre no puede superar 255 caracteres' })
    .trim(),

  parentId: uuidField('El ID de la carpeta padre')
    .optional(),

  description: z
    .string()
    .max(500, { error: 'La descripción no puede superar 500 caracteres' })
    .trim()
    .optional(),

  icon: z
    .string()
    .max(50, { error: 'El icono no puede superar 50 caracteres' })
    .trim()
    .optional(),
  // El icono es un string corto: nombre de icono de la librería
  // que use el frontend, por ejemplo 'folder', 'archive', 'star'.

  color: colorField,
})

export type CreateFolderDto = z.infer<typeof createFolderSchema>

// Actualizar carpeta | PATCH /api/organizations/:orgId/folders/:folderId | Body esperado: cualquier subconjunto de los campos editables

export const updateFolderSchema = z
  .object({
    name:        createFolderSchema.shape.name,
    description: createFolderSchema.shape.description,
    icon:        createFolderSchema.shape.icon,
    color:       createFolderSchema.shape.color,
  })

  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    { message: 'Debes enviar al menos un campo para actualizar' }
  )

export type UpdateFolderDto = z.infer<typeof updateFolderSchema>

// Mover carpeta | POST /api/organizations/:orgId/folders/:folderId/move | Body esperado: { parentId } o { parentId: null } para mover a raíz

export const moveFolderSchema = z.object({
  parentId: uuidField('El ID de la carpeta destino')
    .nullable(),
})

export type MoveFolderDto = z.infer<typeof moveFolderSchema>

// Parámetros de URL

export const folderParamsSchema = z.object({
  orgId:    uuidField('El ID de la organización'),
  folderId: uuidField('El ID de la carpeta'),
})

export type FolderParams = z.infer<typeof folderParamsSchema>

// Query params para listar carpetas | GET /api/organizations/:orgId/folders?parentId=xxx&level=2&search=contratos

export const listFoldersSchema = z.object({
  parentId: uuidField('El ID de la carpeta padre')
    .optional(),

  level: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .pipe(
      z.number()
       .int()
       .min(1, { error: 'El nivel mínimo es 1' })
       .max(8, { error: 'El nivel máximo es 8' })
       .optional()
    ),

  search: z
    .string()
    .max(100, { error: 'La búsqueda no puede superar 100 caracteres' })
    .trim()
    .optional(),
})

export type ListFoldersQuery = z.infer<typeof listFoldersSchema>