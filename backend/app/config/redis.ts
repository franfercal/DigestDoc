// backend/app/config/redis.ts

import { Redis } from 'ioredis'
import { env } from './env.js'

// Cliente Redis

export const redis = new Redis(env.REDIS_URL, {
  enableAutoPipelining: true,
  maxRetriesPerRequest: 3,
  lazyConnect: true,
})

// Eventos de conexión 

redis.on('connect', () => {
  console.log('Redis: conectado')
})

redis.on('error', (err) => {
  console.error('Redis error:', err.message)
})

redis.on('reconnecting', () => {
  console.warn('Redis: reconectando...')
})

// Helpers tipados 
// Refresh tokens 

const REFRESH_TOKEN_PREFIX = 'refresh:'
// Formato token refresh:b0000000-0000-0000-0000-000000000001


export async function storeRefreshToken(
  userId: string,
  tokenHash: string,
  ttlSeconds: number = 7 * 24 * 60 * 60
): Promise<void> {
  await redis.set(
    `${REFRESH_TOKEN_PREFIX}${userId}`,
    tokenHash,
    'EX',
    ttlSeconds
  )
}

export async function getRefreshToken(userId: string): Promise<string | null> {
  return redis.get(`${REFRESH_TOKEN_PREFIX}${userId}`)
}

export async function deleteRefreshToken(userId: string): Promise<void> {
  await redis.del(`${REFRESH_TOKEN_PREFIX}${userId}`)
}

// Caché de permisos 

const PERM_CACHE_PREFIX = 'perm:'
const PERM_CACHE_TTL = 5 * 60

export async function getCachedPermission(
  userId: string,
  resourceType: string,
  resourceId: string,
  action: string
): Promise<boolean | null> {
  const key = `${PERM_CACHE_PREFIX}${userId}:${resourceType}:${resourceId}:${action}`
  const value = await redis.get(key)
  if (value === null) return null        
  return value === 'true'                 
}

export async function setCachedPermission(
  userId: string,
  resourceType: string,
  resourceId: string,
  action: string,
  allowed: boolean
): Promise<void> {
  const key = `${PERM_CACHE_PREFIX}${userId}:${resourceType}:${resourceId}:${action}`
  await redis.set(key, allowed ? 'true' : 'false', 'EX', PERM_CACHE_TTL)
}

export async function invalidatePermissionCache(userId: string): Promise<void> {
  // SCAN más seguro que KEYS en producción. no bloquea Redis.
  const pattern = `${PERM_CACHE_PREFIX}${userId}:*`
  let cursor = '0'
  do {
    const [nextCursor, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 100)
    cursor = nextCursor
    if (keys.length > 0) {
      await redis.del(...keys)
    }
  } while (cursor !== '0')
}

// Verificación de conexión 

export async function testRedisConnection(): Promise<void> {
  try {
    await redis.ping()
    console.log('Redis: conexión verificada')
  } catch (err) {
    console.error('Redis no disponible:', (err as Error).message)
    throw err
  }
}

export default redis