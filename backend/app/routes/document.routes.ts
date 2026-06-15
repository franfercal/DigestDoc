// backend/app/routes/document.routes.ts
import { FastifyInstance } from 'fastify'
import { authenticate }    from '../middleware/auth.middleware.js'
import {
  createDocumentSchema,
  updateDocumentSchema,
  changeDocumentStatusSchema,
  uploadVersionSchema,
  documentParamsSchema,
  listDocumentsSchema,
} from '../schemas/document.schema.js'
import {
  createDocument,
  getDocument,
  listDocuments,
  updateDocument,
  changeDocumentStatus,
  uploadVersion,
  deleteDocument,
  listVersions,
} from '../services/document.service.js'

export async function documentRoutes(app: FastifyInstance): Promise<void> {

  // ── POST /api/organizations/:orgId/documents ───────────────────────────────
  app.post('/:orgId/documents', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId } = request.params as { orgId: string }
    const dto = await createDocumentSchema.parseAsync(request.body)
    const doc = await createDocument(orgId, dto, request.user.id)
    return reply.status(201).send(doc)
  })

  // ── GET /api/organizations/:orgId/documents ────────────────────────────────
  app.get('/:orgId/documents', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId } = request.params as { orgId: string }
    const query = await listDocumentsSchema.parseAsync(request.query)
    const result = await listDocuments(orgId, request.user.id, query)
    return reply.send(result)
  })

  // ── GET /api/organizations/:orgId/documents/:documentId ───────────────────
  app.get('/:orgId/documents/:documentId', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId, documentId } = await documentParamsSchema.parseAsync(request.params)
    const doc = await getDocument(documentId, orgId, request.user.id)
    return reply.send(doc)
  })

  // ── PATCH /api/organizations/:orgId/documents/:documentId ─────────────────
  app.patch('/:orgId/documents/:documentId', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId, documentId } = await documentParamsSchema.parseAsync(request.params)
    const dto = await updateDocumentSchema.parseAsync(request.body)
    const doc = await updateDocument(documentId, orgId, dto, request.user.id)
    return reply.send(doc)
  })

  // ── PATCH /api/organizations/:orgId/documents/:documentId/status ──────────
  app.patch('/:orgId/documents/:documentId/status', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId, documentId } = await documentParamsSchema.parseAsync(request.params)
    const dto = await changeDocumentStatusSchema.parseAsync(request.body)
    const doc = await changeDocumentStatus(documentId, orgId, dto, request.user.id)
    return reply.send(doc)
  })

  // ── POST /api/organizations/:orgId/documents/:documentId/versions ─────────
  // Subida de nueva versión — el archivo va como multipart
  app.post('/:orgId/documents/:documentId/versions', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId, documentId } = await documentParamsSchema.parseAsync(request.params)

    // Procesar el archivo multipart
    const data = await request.file()
    if (!data) {
      throw Object.assign(new Error('No se ha enviado ningún archivo.'), { statusCode: 400 })
    }

    // Leer los campos de texto del multipart
    const comment = (data.fields as Record<string, { value: string }>)?.comment?.value
    const dto = await uploadVersionSchema.parseAsync({ comment })

    // El path en MinIO donde se almacenará el archivo
    // En producción, el worker de upload gestiona esto
    // Aquí construimos el path esperado
    const ext = data.filename.split('.').pop() ?? ''
    const storagePath = `${orgId}/${documentId}/v-new/${data.filename}`

    // TODO: subir el archivo a MinIO aquí o encolar en BullMQ
    // Por ahora registramos los metadatos
    const doc = await uploadVersion(documentId, orgId, dto, request.user.id, {
      storagePath,
      size:     data.file.readableLength ?? 0,
      mimeType: data.mimetype,
      extension: ext,
    })

    return reply.status(201).send(doc)
  })

  // ── GET /api/organizations/:orgId/documents/:documentId/versions ──────────
  app.get('/:orgId/documents/:documentId/versions', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId, documentId } = await documentParamsSchema.parseAsync(request.params)
    const versions = await listVersions(documentId, orgId, request.user.id)
    return reply.send({ data: versions, total: versions.length })
  })

  // ── DELETE /api/organizations/:orgId/documents/:documentId ────────────────
  app.delete('/:orgId/documents/:documentId', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId, documentId } = await documentParamsSchema.parseAsync(request.params)
    await deleteDocument(documentId, orgId, request.user.id)
    return reply.send({ message: 'Documento eliminado correctamente.' })
  })
}