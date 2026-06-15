//backend/app/config/env.ts
// Schema de variables de entorno Zod

import 'dotenv/config'
import { z } from 'zod/v4'


const envSchema = z.object({

  // Servidor 
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),

  PORT: z
    .string()
    .optional()
    .default('3000')
    .transform((v) => parseInt(v, 10)),

  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace'])
    .default('info'),

  // Base de datos PostgreSQL 
  DATABASE_URL: z
    .string({ error: 'DATABASE_URL es obligatoria' })
    .min(1),

  // Redis 
  REDIS_URL: z
    .string({ error: 'REDIS_URL es obligatoria' })
    .min(1),
  // Formato esperado redis://localhost:6379

  // JWT 
  JWT_ACCESS_SECRET: z
    .string({ error: 'JWT_ACCESS_SECRET es obligatoria' })
    .min(32, { error: 'JWT_ACCESS_SECRET debe tener al menos 32 caracteres' }),

  JWT_REFRESH_SECRET: z
    .string({ error: 'JWT_REFRESH_SECRET es obligatoria' })
    .min(32, { error: 'JWT_REFRESH_SECRET debe tener al menos 32 caracteres' }),

  JWT_ACCESS_EXPIRES_IN: z
    .string()
    .default('15m'),

  JWT_REFRESH_EXPIRES_IN: z
    .string()
    .default('7d'),

  // MinIO (almacenamiento de archivos)
  MINIO_ENDPOINT: z.string().default('localhost'),
  MINIO_PORT: z
    .string()
    .default('9000')
    .transform((v) => parseInt(v, 10)),
  MINIO_ROOT_USER: z
    .string({ error: 'MINIO_ACCESS_KEY es obligatoria' })
    .min(1),
MINIO_ROOT_PASSWORD: z
    .string({ error: 'MINIO_SECRET_KEY es obligatoria' })
    .min(1),
  MINIO_USE_SSL: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),

  // CORS
  CORS_ORIGIN: z
    .string()
    .default('http://localhost:5173'),

  // Rate limiting
  RATE_LIMIT_MAX: z
    .string()
    .default('100')
    .transform((v) => parseInt(v, 10)),

  RATE_LIMIT_WINDOW: z
    .string()
    .default('1 minute'),

  // Archivos
  MAX_FILE_SIZE_MB: z
    .string()
    .default('50')
    .transform((v) => parseInt(v, 10)),

  // Ollama (IA local)
  OLLAMA_BASE_URL: z
    .string()
    .default('http://localhost:11434'),

  OLLAMA_EMBED_MODEL: z
    .string()
    .default('nomic-embed-text'),

  OLLAMA_CHAT_MODEL: z
    .string()
    .default('llama3'),
})

// Validar y exportar 
const result = envSchema.safeParse(process.env)

if (!result.success) {
  console.error('Variables de entorno inválidas o faltantes:\n')
  const issues = result.error.issues
  for (const issue of issues) {
    console.error(`  • ${issue.path.join('.')}: ${issue.message}`)
  }
  console.error('\nRevisa tu archivo .env y vuelve a arrancar el servidor.\n')
  process.exit(1)
}

export const env = result.data