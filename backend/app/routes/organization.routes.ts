// backend/app/routes/organization.routes.ts
import { FastifyInstance }       from 'fastify'
import { authenticate, requireSuperadmin } from '../middleware/auth.middleware.js'
import {
  createOrganizationSchema,
  updateOrganizationSchema,
  orgParamsSchema,
  listOrganizationsSchema,
  inviteMemberSchema,
  updateMemberRoleSchema,
} from '../schemas/organization.schema.js'
import {
  createOrganization,
  getOrganization,
  listOrganizations,
  listUserOrganizations,
  updateOrganization,
  listMembers,
  inviteMember,
  updateMemberRole,
  removeMember,
} from '../services/organization.service.js'

export async function organizationRoutes(app: FastifyInstance): Promise<void> {

  //  POST /api/organizations 
  // Cualquier usuario autenticado puede crear una organización
  
  app.post('/', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const dto = await createOrganizationSchema.parseAsync(request.body)
    const org = await createOrganization(dto, request.user.id)
    return reply.status(201).send(org)
  })

  //  GET /api/organizations 
  // Superadmin: lista todas | Usuario normal: lista las suyas

  app.get('/', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    if (request.user.isSuperadmin) {
      const query = await listOrganizationsSchema.parseAsync(request.query)
      const result = await listOrganizations(query)
      return reply.send(result)
    }
    const orgs = await listUserOrganizations(request.user.id)
    return reply.send({ data: orgs, total: orgs.length })
  })

  //  GET /api/organizations/:orgId 

  app.get('/:orgId', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId } = await orgParamsSchema.parseAsync(request.params)
    const org = await getOrganization(orgId, request.user.id)
    return reply.send(org)
  })

  //  PATCH /api/organizations/:orgId 

  app.patch('/:orgId', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId } = await orgParamsSchema.parseAsync(request.params)
    const dto = await updateOrganizationSchema.parseAsync(request.body)
    const org = await updateOrganization(orgId, dto, request.user.id)
    return reply.send(org)
  })

  //  GET /api/organizations/:orgId/members 

  app.get('/:orgId/members', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId } = await orgParamsSchema.parseAsync(request.params)
    const members = await listMembers(orgId, request.user.id)
    return reply.send({ data: members, total: members.length })
  })

  //  POST /api/organizations/:orgId/members 

  app.post('/:orgId/members', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { orgId } = await orgParamsSchema.parseAsync(request.params)
    const dto = await inviteMemberSchema.parseAsync(request.body)
    await inviteMember(orgId, dto, request.user.id)
    return reply.status(201).send({ message: 'Invitación enviada correctamente.' })
  })

  //  PATCH /api/organizations/:orgId/members/:userId 

  app.patch('/:orgId/members/:userId', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const params = request.params as { orgId: string; userId: string }
    const dto = await updateMemberRoleSchema.parseAsync(request.body)
    await updateMemberRole(params.orgId, params.userId, dto, request.user.id)
    return reply.send({ message: 'Rol actualizado correctamente.' })
  })

  //  DELETE /api/organizations/:orgId/members/:userId 

  app.delete('/:orgId/members/:userId', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const params = request.params as { orgId: string; userId: string }
    await removeMember(params.orgId, params.userId, request.user.id)
    return reply.send({ message: 'Miembro eliminado correctamente.' })
  })

  //  DELETE /api/organizations/:orgId 
  // Solo superadmin puede eliminar una organización

  app.delete('/:orgId', {
    preHandler: [authenticate, requireSuperadmin],
  }, async (request, reply) => {
    const { orgId } = await orgParamsSchema.parseAsync(request.params)
    // CASCADE en la BD elimina todos los recursos asociados
    await import('../db/client.js').then(({ sql }) =>
      sql`DELETE FROM organizations WHERE id = ${orgId}`
    )
    return reply.send({ message: 'Organización eliminada correctamente.' })
  })
}