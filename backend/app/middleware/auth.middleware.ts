// backend/app/middleware/auth.middleware.ts
import { FastifyRequest, FastifyReply } from 'fastify'
import { verifyAccessToken }            from '../services/auth.service.js'
import { sql }                          from '../db/client.js'

declare module 'fastify' {
  interface FastifyRequest {
    user: {
      id:          string
      email:       string
      name:        string
      role:        string
      orgId:       string | null
      isActive:    boolean
      isSuperadmin: boolean
    }
  }
}

// authenticate Middleware para verificar el token JWT y cargar el usuario en request.user.

export async function authenticate(
  request: FastifyRequest,
  _reply:  FastifyReply
): Promise<void> {

  const header = request.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    throw Object.assign(
      new Error('Se requiere autenticación. Incluye el header: Authorization: Bearer <token>'),
      { statusCode: 401, name: 'UnauthorizedError' }
    )
  }

  const token   = header.slice(7)
  let payload: ReturnType<typeof verifyAccessToken>

  try {
    payload = verifyAccessToken(token)
  } catch (err: unknown) {
    const isExpired = (err as Error).name === 'TokenExpiredError'
    throw Object.assign(
      new Error(isExpired
        ? 'El token ha expirado. Por favor, renuévalo.'
        : 'Token inválido o malformado.'
      ),
      { statusCode: 401, name: 'UnauthorizedError' }
    )
  }

  const result = await sql`
    SELECT
      u.id,
      u.email,
      u.name,
      u.is_active,
      u.is_superadmin,
      uo.role,
      uo.org_id
    FROM users u
    LEFT JOIN user_organizations uo
      ON uo.user_id = u.id
      AND uo.status = 'active'
      AND uo.org_id = ${payload.orgId ?? null}
    WHERE u.id = ${payload.sub}
    LIMIT 1
  `
  const user = result[0] as {
    id:          string
    email:       string
    name:        string
    isActive:    boolean
    isSuperadmin: boolean
    role:        string | null
    orgId:       string | null
  } | undefined

  if (!user) {
    throw Object.assign(
      new Error('El usuario asociado a este token ya no existe.'),
      { statusCode: 401, name: 'UnauthorizedError' }
    )
  }

  if (!user.isActive) {
    throw Object.assign(
      new Error('Tu cuenta ha sido desactivada. Contacta al administrador.'),
      { statusCode: 403, name: 'ForbiddenError' }
    )
  }

  request.user = {
    id:          user.id,
    email:       user.email,
    name:        user.name,
    role:        user.role        ?? 'viewer',
    orgId:       user.orgId       ?? null,
    isActive:    user.isActive,
    isSuperadmin: user.isSuperadmin,
  }
}

// requireRole

export function requireRole(...roles: string[]) {
  return async (request: FastifyRequest, _reply: FastifyReply): Promise<void> => {

    if (request.user?.isSuperadmin) return

    if (!roles.includes(request.user?.role)) {
      throw Object.assign(
        new Error(`Acceso restringido. Se requiere rol: ${roles.join(' o ')}`),
        { statusCode: 403, name: 'ForbiddenError' }
      )
    }
  }
}

// requireSuperadmin

export async function requireSuperadmin(
  request: FastifyRequest,
  _reply:  FastifyReply
): Promise<void> {
  if (!request.user?.isSuperadmin) {
    throw Object.assign(
      new Error('Acceso restringido a superadministradores.'),
      { statusCode: 403, name: 'ForbiddenError' }
    )
  }
}