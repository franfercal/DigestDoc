import { z } from 'zod/v4'

// Campos reutilizables 

const uuidField = (label: string) =>
  z.uuid({ error: `${label} debe ser un UUID válido` })

const commentField = z
  .string()
  .max(1000, { error: 'El comentario no puede superar 1000 caracteres' })
  .trim()
  .optional()

// Iniciar flujo de aprobación | POST /api/organizations/:orgId/documents/:documentId/approvals | Body esperado: { reviewerId, comment? }

export const createApprovalFlowSchema = z.object({
  reviewerId: uuidField('El ID del revisor'),
  comment: commentField,
})

export type CreateApprovalFlowDto = z.infer<typeof createApprovalFlowSchema>

//  Resolver un flujo: aprobar o rechazar | PATCH /api/organizations/:orgId/approvals/:flowId/resolve | Body esperado: { action, comment? }

export const resolveApprovalSchema = z
  .object({
    action: z.enum(
      ['approved', 'rejected'],
      { error: 'La acción debe ser: approved o rejected' }
    ),

    comment: commentField,
  })
  .refine(
    (data) => {
      if (data.action === 'rejected' && !data.comment) return false
      return true
    },
    {
      message: 'El comentario es obligatorio al rechazar un documento',
      path: ['comment'],
    }
  )

export type ResolveApprovalDto = z.infer<typeof resolveApprovalSchema>

// Cancelar un flujo | PATCH /api/organizations/:orgId/approvals/:flowId/cancel | Body esperado: { comment? }

export const cancelApprovalSchema = z.object({
  comment: commentField,
})

export type CancelApprovalDto = z.infer<typeof cancelApprovalSchema>

// Añadir comentario a un flujo | POST /api/organizations/:orgId/approvals/:flowId/comments | Body esperado: { comment }

export const addApprovalCommentSchema = z.object({
  comment: z
    .string({ error: 'El comentario es obligatorio' })
    .min(1,    { error: 'El comentario no puede estar vacío' })
    .max(1000, { error: 'El comentario no puede superar 1000 caracteres' })
    .trim(),
})

export type AddApprovalCommentDto = z.infer<typeof addApprovalCommentSchema>

// Parámetros de URL

export const approvalParamsSchema = z.object({
  orgId:  uuidField('El ID de la organización'),
  flowId: uuidField('El ID del flujo de aprobación'),
})

export type ApprovalParams = z.infer<typeof approvalParamsSchema>

// Query params para listar flujos de aprobación | GET /api/organizations/:orgId/approvals?status=pending&role=reviewer

export const listApprovalsSchema = z.object({
  status: z
    .enum(
      ['pending', 'approved', 'rejected', 'cancelled'],
      { error: 'Estado no válido' }
    )
    .optional(),

  role: z
    .enum(
      ['submitter', 'reviewer'],
      { error: 'El rol debe ser: submitter o reviewer' }
    )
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
})

export type ListApprovalsQuery = z.infer<typeof listApprovalsSchema>