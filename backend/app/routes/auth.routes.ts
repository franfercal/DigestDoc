// backend/app/routes/auth.routes.ts
import { FastifyInstance } from 'fastify'
import {
  loginSchema,
  registerSchema,
  refreshTokenSchema,
  changePasswordSchema,
} from '../schemas/auth.schema.js'
import {
  login,
  register,
  refresh,
  logout,
} from '../services/auth.service.js'
import { authenticate } from '../middleware/auth.middleware.js'

// Plugin de rutas

export async function authRoutes(app: FastifyInstance): Promise<void> {

  // POST /api/auth/register
  app.post('/register', async (request, reply) => {
    const dto = await registerSchema.parseAsync(request.body)
    const tokens = await register(dto)
    return reply.status(201).send({
      message: 'Cuenta creada correctamente.',
      ...tokens,
    })
  })

  // POST /api/auth/login 
  app.post('/login', async (request, reply) => {
    const dto = await loginSchema.parseAsync(request.body)
    const tokens = await login(dto)
    return reply.status(200).send({
      message: 'Sesión iniciada correctamente.',
      ...tokens,
    })
  })

  // POST /api/auth/refresh
  app.post('/refresh', async (request, reply) => {
    const { refreshToken } = await refreshTokenSchema.parseAsync(request.body)
    const tokens = await refresh(refreshToken)
    return reply.status(200).send(tokens)
  })

  // POST /api/auth/logout
  app.post('/logout', {
    preHandler: [authenticate],
  }, async (request, reply) => {

    await logout(request.user.id)

    return reply.status(200).send({
      message: 'Sesión cerrada correctamente.',
    })
  })

  // GET /api/auth/me

  app.get('/me', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { id, email, name, role, orgId, isSuperadmin } = request.user
    return reply.status(200).send({
      id,
      email,
      name,
      role,
      orgId,
      isSuperadmin,
    })
  })

  // POST /api/auth/change-password
  app.post('/change-password', {
    preHandler: [authenticate],
  }, async (request) => {                   //request, reply
    const dto = await changePasswordSchema.parseAsync(request.body)
    void dto
    throw Object.assign(
      new Error('Endpoint en desarrollo.'),
      { statusCode: 501 }
    )
  })
}