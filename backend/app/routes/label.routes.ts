// backend/app/routes/label.routes.ts
import { FastifyInstance } from 'fastify'
import { authenticate }    from '../middleware/auth.middleware.js'
import {
  createLabelSchema,
  updateLabelSchema,
  assignLabelSchema,
  labelParamsSchema,
  listLabelsSchema,
} from '../schemas/label.schema.js'
import {
  createLabel, listLabels, updateLabel,
  deleteLabel, assignLabel, removeLabel,
} from '../services/label.service.js'

export async function labelRoutes(app: FastifyInstance): Promise<void> {

  app.post('/:orgId/labels', { preHandler: [authenticate] }, async (request, reply) => {
    const { orgId } = request.params as { orgId: string }
    const dto = await createLabelSchema.parseAsync(request.body)
    const label = await createLabel(orgId, dto, request.user.id)
    return reply.status(201).send(label)
  })

  app.get('/:orgId/labels', { preHandler: [authenticate] }, async (request, reply) => {
    const { orgId } = request.params as { orgId: string }
    const query = await listLabelsSchema.parseAsync(request.query)
    const labels = await listLabels(orgId, request.user.id, query)
    return reply.send({ data: labels, total: labels.length })
  })

  app.patch('/:orgId/labels/:labelId', { preHandler: [authenticate] }, async (request, reply) => {
    const { orgId, labelId } = await labelParamsSchema.parseAsync(request.params)
    const dto = await updateLabelSchema.parseAsync(request.body)
    const label = await updateLabel(orgId, labelId, dto, request.user.id)
    return reply.send(label)
  })

  app.delete('/:orgId/labels/:labelId', { preHandler: [authenticate] }, async (request, reply) => {
    const { orgId, labelId } = await labelParamsSchema.parseAsync(request.params)
    await deleteLabel(orgId, labelId, request.user.id)
    return reply.send({ message: 'Etiqueta eliminada correctamente.' })
  })

  // Asignar/quitar etiqueta a documento
  app.post('/:orgId/documents/:documentId/labels', { preHandler: [authenticate] }, async (request, reply) => {
    const { orgId } = request.params as { orgId: string; documentId: string }
    const { documentId } = request.params as { documentId: string }
    const { labelId } = await assignLabelSchema.parseAsync(request.body)
    await assignLabel(orgId, documentId, labelId, request.user.id)
    return reply.status(201).send({ message: 'Etiqueta asignada correctamente.' })
  })

  app.delete('/:orgId/documents/:documentId/labels/:labelId', { preHandler: [authenticate] }, async (request, reply) => {
    const { orgId, documentId, labelId } = request.params as { orgId: string; documentId: string; labelId: string }
    await removeLabel(orgId, documentId, labelId, request.user.id)
    return reply.send({ message: 'Etiqueta eliminada del documento.' })
  })
}