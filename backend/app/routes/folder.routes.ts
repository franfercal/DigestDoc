// backend/app/routes/folder.routes.ts
import { FastifyInstance } from 'fastify'
import { authenticate }    from '../middleware/auth.middleware.js'
import {
  createFolderSchema,
  updateFolderSchema,
  moveFolderSchema,
  folderParamsSchema,
  listFoldersSchema,
} from '../schemas/folder.schema.js'
import {
  createFolder,
  getFolder,
  listFolders,
  updateFolder,
  moveFolder,
  deleteFolder,
} from '../services/folder.service.js'

export async function folderRoutes(app: FastifyInstance): Promise<void> {

  // ── POST /api/organizations/:orgId/folders ────────────────────────────────
  app.post('/:orgId/folders', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId } = request.params as { orgId: string }
    const dto = await createFolderSchema.parseAsync(request.body)
    const folder = await createFolder(orgId, dto, request.user.id)
    return reply.status(201).send(folder)
  })

  // ── GET /api/organizations/:orgId/folders ─────────────────────────────────
  app.get('/:orgId/folders', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId } = request.params as { orgId: string }
    const query = await listFoldersSchema.parseAsync(request.query)
    const folders = await listFolders(orgId, request.user.id, query)
    return reply.send({ data: folders, total: folders.length })
  })

  // ── GET /api/organizations/:orgId/folders/:folderId ───────────────────────
  app.get('/:orgId/folders/:folderId', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId, folderId } = await folderParamsSchema.parseAsync(request.params)
    const folder = await getFolder(folderId, orgId, request.user.id)
    return reply.send(folder)
  })

  // ── PATCH /api/organizations/:orgId/folders/:folderId ─────────────────────
  app.patch('/:orgId/folders/:folderId', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId, folderId } = await folderParamsSchema.parseAsync(request.params)
    const dto = await updateFolderSchema.parseAsync(request.body)
    const folder = await updateFolder(folderId, orgId, dto, request.user.id)
    return reply.send(folder)
  })

  // ── POST /api/organizations/:orgId/folders/:folderId/move ─────────────────
  app.post('/:orgId/folders/:folderId/move', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId, folderId } = await folderParamsSchema.parseAsync(request.params)
    const dto = await moveFolderSchema.parseAsync(request.body)
    const folder = await moveFolder(folderId, orgId, dto, request.user.id)
    return reply.send(folder)
  })

  // ── DELETE /api/organizations/:orgId/folders/:folderId ────────────────────
  app.delete('/:orgId/folders/:folderId', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId, folderId } = await folderParamsSchema.parseAsync(request.params)
    await deleteFolder(folderId, orgId, request.user.id)
    return reply.send({ message: 'Carpeta eliminada correctamente.' })
  })
}