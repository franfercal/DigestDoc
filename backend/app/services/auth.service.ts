// backend/app/services/auth.service.ts
import bcrypt                        from 'bcrypt'
import jwt, { type SignOptions }     from 'jsonwebtoken'
import { createHash }                from 'crypto'
import { sql }                       from '../db/client.js'
import { env }                       from '../config/env.js'
import {
  storeRefreshToken,
  getRefreshToken,
  deleteRefreshToken,
} from '../config/redis.js'
import type { LoginDto, RegisterDto } from '../schemas/auth.schema.js'

// Tipos 
interface JwtPayload {
  sub:   string        // subject ID del usuario
  email: string
  name:  string
  role:  string
  orgId: string | null
}

interface AuthTokens {
  accessToken:  string
  refreshToken: string
}

interface UserRow {
  id:           string
  email:        string
  name:         string
  passwordHash: string
  isActive:     boolean
  isSuperadmin: boolean
}

interface MembershipRow {
  role:  string
  orgId: string
}

// Helper interno: hash de token
function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

// Helpers de tokens
export function generateAccessToken(payload: JwtPayload): string {
  const options: SignOptions = {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN as SignOptions['expiresIn'],
  }
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, options)
}

export function generateRefreshToken(userId: string): string {
  const options: SignOptions = {
    expiresIn: env.JWT_REFRESH_EXPIRES_IN as SignOptions['expiresIn'],
  }
  return jwt.sign({ sub: userId }, env.JWT_REFRESH_SECRET, options)
}

export function verifyAccessToken(token: string): JwtPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as JwtPayload
}

export function verifyRefreshToken(token: string): { sub: string } {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as { sub: string }
}

// Helper generar par de tokens
async function generateTokenPair(user: UserRow): Promise<AuthTokens> {
  const membershipResult = await sql`
    SELECT role, org_id
    FROM user_organizations
    WHERE user_id = ${user.id} AND status = 'active'
    ORDER BY created_at ASC
    LIMIT 1
  `
  const membership = membershipResult[0] as MembershipRow | undefined
  const payload: JwtPayload = {
    sub:   user.id,
    email: user.email,
    name:  user.name,
    role:  membership?.role  ?? 'viewer',
    orgId: membership?.orgId ?? null,
  }

  const accessToken  = generateAccessToken(payload)
  const refreshToken = generateRefreshToken(user.id)
  const ttlSeconds = 7 * 24 * 60 * 60
  await storeRefreshToken(user.id, hashToken(refreshToken), ttlSeconds)
  return { accessToken, refreshToken }
}

// Registro
export async function register(dto: RegisterDto): Promise<AuthTokens> {
  const existingResult = await sql`
    SELECT id FROM users WHERE email = ${dto.email}
  `
  const existing = existingResult[0] as { id: string } | undefined
  if (existing) {
    throw Object.assign(
      new Error('Ya existe una cuenta con ese email'),
      { statusCode: 409 }
    )
  }

  // Hashear la contraseña
  const passwordHash = await bcrypt.hash(dto.password, 12)
  const insertResult = await sql`
    INSERT INTO users (email, password_hash, name)
    VALUES (${dto.email}, ${passwordHash}, ${dto.name})
    RETURNING id, email, name, is_active, is_superadmin
  `
  const user = insertResult[0] as UserRow
  return generateTokenPair(user)
}

// Login

export async function login(dto: LoginDto): Promise<AuthTokens> {
  const userResult = await sql`
    SELECT id, email, name, password_hash, is_active, is_superadmin
    FROM users
    WHERE email = ${dto.email}
  `
  const user = userResult[0] as UserRow | undefined
  const dummyHash = '$2b$12$invalidhashfortimingattackprevention000000000000000000'
  const passwordMatch = await bcrypt.compare(
    dto.password,
    user?.passwordHash ?? dummyHash
  )

  if (!user || !passwordMatch) {
    throw Object.assign(
      new Error('Email o contraseña incorrectos'),
      { statusCode: 401 }
    )
  }

  if (!user.isActive) {
    throw Object.assign(
      new Error('Tu cuenta ha sido desactivada. Contacta al administrador.'),
      { statusCode: 403 }
    )
  }
  await sql`
    UPDATE users SET last_login_at = now() WHERE id = ${user.id}
  `
  return generateTokenPair(user)
}

// Refresh token
export async function refresh(refreshToken: string): Promise<AuthTokens> {
  let payload: { sub: string }
  try {
    payload = verifyRefreshToken(refreshToken)
  } catch {
    throw Object.assign(
      new Error('Refresh token inválido o expirado'),
      { statusCode: 401 }
    )
  }
  const storedHash = await getRefreshToken(payload.sub)
  if (!storedHash) {
    throw Object.assign(
      new Error('Sesión expirada. Por favor, inicia sesión de nuevo.'),
      { statusCode: 401 }
    )
  }
  const tokenHash = hashToken(refreshToken)
  if (tokenHash !== storedHash) {
    await deleteRefreshToken(payload.sub)
    throw Object.assign(
      new Error('Refresh token inválido. Por favor, inicia sesión de nuevo.'),
      { statusCode: 401 }
    )
  }
  const freshResult = await sql`
    SELECT id, email, name, is_active, is_superadmin
    FROM users WHERE id = ${payload.sub}
  `
  const user = freshResult[0] as UserRow | undefined
  if (!user || !user.isActive) {
    throw Object.assign(
      new Error('Usuario no encontrado o desactivado'),
      { statusCode: 401 }
    )
  }
  return generateTokenPair(user)
}

// Logout 
export async function logout(userId: string): Promise<void> {
  await deleteRefreshToken(userId)
}