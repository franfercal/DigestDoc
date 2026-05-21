// backend/app/schemas/document.schema.ts
import { z } from 'zod/v4'

// Campos reutilizables

const uuidField = (label: string) =>
  z.uuid({ error: `${label} debe ser un UUID válido` })

const documentStatus = z.enum(
  ['draft', 'in_review', 'approved', 'rejected', 'expired', 'deleted'],
  { error: 'Estado no válido' }
)

// Crear documento | POST /api/organizations/:orgId/documents | Body esperado: { title, folderId?, description?, expiresAt? }

export const createDocumentSchema = z.object({
  title: z
    .string({ error: 'El título es obligatorio' })
    .min(1,   { error: 'El título no puede estar vacío' })
    .max(500, { error: 'El título no puede superar 500 caracteres' })
    .trim(),

  folderId: uuidField('El ID de la carpeta')
    .optional(),

  description: z
    .string()
    .max(1000, { error: 'La descripción no puede superar 1000 caracteres' })
    .trim()
    .optional(),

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

export type CreateDocumentDto = z.infer<typeof createDocumentSchema>

export const updateDocumentSchema = z
  .object({
    title:       createDocumentSchema.shape.title,
    description: createDocumentSchema.shape.description,
    folderId:    createDocumentSchema.shape.folderId,
    expiresAt:   createDocumentSchema.shape.expiresAt,
  })
  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    { message: 'Debes enviar al menos un campo para actualizar' }
  )

export type UpdateDocumentDto = z.infer<typeof updateDocumentSchema>

export const changeDocumentStatusSchema = z.object({
  status: documentStatus,

  comment: z
    .string()
    .max(1000, { error: 'El comentario no puede superar 1000 caracteres' })
    .trim()
    .optional(),
})

export type ChangeDocumentStatusDto = z.infer<typeof changeDocumentStatusSchema>

export const uploadVersionSchema = z.object({
  comment: z
    .string()
    .max(500, { error: 'El comentario no puede superar 500 caracteres' })
    .trim()
    .optional(),
})

export type UploadVersionDto = z.infer<typeof uploadVersionSchema>

// Parámetros de URL

export const documentParamsSchema = z.object({
  orgId:      uuidField('El ID de la organización'),
  documentId: uuidField('El ID del documento'),
})

export type DocumentParams = z.infer<typeof documentParamsSchema>

export const documentVersionParamsSchema = documentParamsSchema.extend({
  versionNumber: z
    .string()
    .transform((val) => parseInt(val, 10))
    .pipe(
      z.number()
       .int()
       .min(1, { error: 'El número de versión debe ser mayor que 0' })
    ),
})

export type DocumentVersionParams = z.infer<typeof documentVersionParamsSchema>

// Query params para listar documentos 

export const listDocumentsSchema = z.object({
  folderId: uuidField('El ID de la carpeta')
    .optional(),

  status: documentStatus
    .optional(),

  search: z
    .string()
    .max(200, { error: 'La búsqueda no puede superar 200 caracteres' })
    .trim()
    .optional(),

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

  sortBy: z
    .enum(['created_at', 'updated_at', 'title', 'size'], {
      error: 'sortBy debe ser: created_at, updated_at, title o size',
    })
    .optional()
    .default('updated_at'),

  sortOrder: z
    .enum(['asc', 'desc'], {
      error: 'sortOrder debe ser: asc o desc',
    })
    .optional()
    .default('desc'),

  expiresWithin: z
    .string()
    .optional()
    .transform((val) => (val ? parseInt(val, 10) : undefined))
    .pipe(
      z.number()
       .int()
       .min(1)
       .max(365, { error: 'expiresWithin máximo es 365 días' })
       .optional()
    ),
})

export type ListDocumentsQuery = z.infer<typeof listDocumentsSchema>