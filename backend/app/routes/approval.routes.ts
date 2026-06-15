// backend/app/routes/approval.routes.ts
import { FastifyInstance } from 'fastify'
import { authenticate }    from '../middleware/auth.middleware.js'
import {
  createApprovalFlowSchema,
  resolveApprovalSchema,
  cancelApprovalSchema,
  addApprovalCommentSchema,
  approvalParamsSchema,
  listApprovalsSchema,
} from '../schemas/approval.schema.js'
import {
  createApprovalFlow, resolveApproval,
  cancelApproval, addComment, listApprovals,
} from '../services/approval.service.js'

export async function approvalRoutes(app: FastifyInstance): Promise<void> {

  app.post('/:orgId/documents/:documentId/approvals', { preHandler: [authenticate] }, async (request, reply) => {
    const { orgId, documentId } = request.params as { orgId: string; documentId: string }
    const dto = await createApprovalFlowSchema.parseAsync(request.body)
    const flow = await createApprovalFlow(orgId, documentId, dto, request.user.id)
    return reply.status(201).send(flow)
  })

  app.get('/:orgId/approvals', { preHandler: [authenticate] }, async (request, reply) => {
    const { orgId } = request.params as { orgId: string }
    const query = await listApprovalsSchema.parseAsync(request.query)
    const result = await listApprovals(orgId, request.user.id, query)
    return reply.send(result)
  })

  app.patch('/:orgId/approvals/:flowId/resolve', { preHandler: [authenticate] }, async (request, reply) => {
    const { orgId, flowId } = await approvalParamsSchema.parseAsync(request.params)
    const dto = await resolveApprovalSchema.parseAsync(request.body)
    const flow = await resolveApproval(orgId, flowId, dto, request.user.id)
    return reply.send(flow)
  })

  app.patch('/:orgId/approvals/:flowId/cancel', { preHandler: [authenticate] }, async (request, reply) => {
    const { orgId, flowId } = await approvalParamsSchema.parseAsync(request.params)
    const dto = await cancelApprovalSchema.parseAsync(request.body)
    await cancelApproval(orgId, flowId, dto, request.user.id)
    return reply.send({ message: 'Flujo cancelado correctamente.' })
  })

  app.post('/:orgId/approvals/:flowId/comments', { preHandler: [authenticate] }, async (request, reply) => {
    const { flowId } = await approvalParamsSchema.parseAsync(request.params)
    const dto = await addApprovalCommentSchema.parseAsync(request.body)
    await addComment(flowId, dto, request.user.id)
    return reply.status(201).send({ message: 'Comentario añadido.' })
  })
}