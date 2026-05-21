// backend/app/schemas/label.schema.ts
import { z } from 'zod/v4'

// Campos reutilizables 

const uuidField = (label: string) =>
  z.uuid({ error: `${label} debe ser un UUID válido` })

const colorField = z
  .string()
  .regex(
    /^#[0-9A-Fa-f]{6}$/,
    { error: 'El color debe ser un hexadecimal válido, ej: #EF4444' }
  )

// Crear etiqueta | POST /api/organizations/:orgId/labels |// Body esperado: { name, color?, description?, scope? }

export const createLabelSchema = z.object({
  name: z
    .string({ error: 'El nombre es obligatorio' })
    .min(1,   { error: 'El nombre no puede estar vacío' })
    .max(50,  { error: 'El nombre no puede superar 50 caracteres' })
    .trim(),

  color: colorField
    .optional()
    .default('#6B7280'), // Gris por defecto

  description: z
    .string()
    .max(200, { error: 'La descripción no puede superar 200 caracteres' })
    .trim()
    .optional(),

  scope: z
    .enum(['org', 'user'], {
      error: 'El ámbito debe ser: org o user',
    })
    .optional()
    .default('org'),
})

export type CreateLabelDto = z.infer<typeof createLabelSchema>

// Actualizar etiqueta | PATCH /api/organizations/:orgId/labels/:labelId | Body esperado: cualquier subconjunto de los campos editables

export const updateLabelSchema = z
  .object({
    name:        createLabelSchema.shape.name,
    color:       colorField.optional(),
    description: createLabelSchema.shape.description,
  })

  .partial()
  .refine(
    (data) => Object.keys(data).length > 0,
    { message: 'Debes enviar al menos un campo para actualizar' }
  )

export type UpdateLabelDto = z.infer<typeof updateLabelSchema>

// Asignar etiqueta a un documento | POST /api/organizations/:orgId/documents/:documentId/labels | Body esperado: { labelId }

export const assignLabelSchema = z.object({
  labelId: uuidField('El ID de la etiqueta'),
})

export type AssignLabelDto = z.infer<typeof assignLabelSchema>

// Parámetros de URL 

export const labelParamsSchema = z.object({
  orgId:   uuidField('El ID de la organización'),
  labelId: uuidField('El ID de la etiqueta'),
})

export type LabelParams = z.infer<typeof labelParamsSchema>

//  Query params para listar etiquetas | GET /api/organizations/:orgId/labels?scope=org&search=urgente

export const listLabelsSchema = z.object({
  scope: z
    .enum(['org', 'user'], {
      error: 'El ámbito debe ser: org o user',
    })
    .optional(),

  search: z
    .string()
    .max(100, { error: 'La búsqueda no puede superar 100 caracteres' })
    .trim()
    .optional(),
})

export type ListLabelsQuery = z.infer<typeof listLabelsSchema>