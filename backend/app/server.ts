// backend/app/server.ts
import { createServer }          from 'http'
import Fastify                   from 'fastify'
import cors                      from '@fastify/cors'
import helmet                    from '@fastify/helmet'
import rateLimit                 from '@fastify/rate-limit'
import multipart                 from '@fastify/multipart'
import { ZodError }              from 'zod/v4'
import { env }                   from './config/env.js'
import { testConnection }        from './db/client.js'
import { testRedisConnection, redis } from './config/redis.js'
import { scheduleRecurringJobs } from './workers/workers.bootstrap.js'
import { createWsServer }        from './services/ws/ws.service.js'

// Rutas
import { authRoutes }            from './routes/auth.routes.js'
import { organizationRoutes }    from './routes/organization.routes.js'
import { folderRoutes }          from './routes/folder.routes.js'
import { documentRoutes }        from './routes/document.routes.js'
import { labelRoutes }           from './routes/label.routes.js'
import { approvalRoutes }        from './routes/approval.routes.js'
import { notificationRoutes }    from './services/ws/notifications.routes.js'

// ─── Servidor HTTP ────────────────────────────────────────────────────────────
// Creamos el servidor HTTP manualmente para que WebSockets y Fastify
// compartan el mismo puerto (3000) sin necesitar un puerto adicional.

const httpServer = createServer()

// ─── Instancia de Fastify ─────────────────────────────────────────────────────

const app = Fastify({
  logger: {
    level: env.LOG_LEVEL,
    transport: env.NODE_ENV === 'development'
      ? { target: 'pino-pretty', options: { colorize: true } }
      : undefined,
  },
  serverFactory: (handler) => {
    // Conectamos Fastify al servidor HTTP que ya creamos.
    // Cuando llegue una petición HTTP, httpServer la pasa a Fastify.
    // Cuando llegue una petición WebSocket (/ws), la gestiona ws.service.ts.
    httpServer.on('request', handler)
    return httpServer
  },
})

// ─── Plugins ──────────────────────────────────────────────────────────────────

// CORS — permite peticiones desde el frontend (Vite en :5173)
await app.register(cors, {
  origin:      env.CORS_ORIGIN,
  credentials: true,
})

// Helmet — cabeceras de seguridad HTTP
await app.register(helmet, {
  contentSecurityPolicy: false, // lo gestiona Vite en el frontend
})

// Rate limiting — protección contra fuerza bruta, usa Redis
await app.register(rateLimit, {
  redis,
  max:        env.RATE_LIMIT_MAX,
  timeWindow: env.RATE_LIMIT_WINDOW,
  errorResponseBuilder: () => ({
    statusCode: 429,
    error:      'Too Many Requests',
    message:    'Has excedido el límite de peticiones. Espera un momento.',
  }),
})

// Multipart — necesario para subida de archivos
await app.register(multipart, {
  limits: {
    fileSize: env.MAX_FILE_SIZE_MB * 1024 * 1024,
    files:    1,
  },
})

// ─── Error handler global ─────────────────────────────────────────────────────

app.setErrorHandler((error, _request, reply) => {

  // Errores de validación Zod → 400
  if (error instanceof ZodError) {
    return reply.status(400).send({
      statusCode: 400,
      error:      'Validation Error',
      message:    'Los datos enviados no son válidos.',
      issues: error.issues.map(issue => ({
        field:   issue.path.join('.'),
        message: issue.message,
      })),
    })
  }

  // Errores con statusCode propio (lanzados en los servicios)
  const statusCode = (error as { statusCode?: number }).statusCode ?? 500

  // En producción no revelar detalles de errores internos
  const message = statusCode >= 500 && env.NODE_ENV === 'production'
    ? 'Error interno del servidor.'
    : (error as Error).message

  app.log.error(error)

  return reply.status(statusCode).send({
    statusCode,
    error:   (error as Error).name ?? 'Error',
    message,
  })
})

// ─── Rutas ────────────────────────────────────────────────────────────────────

// Health check — GET /health (sin prefijo, sin autenticación)
app.get('/health', async () => ({
  status:    'ok',
  project:   'DigestDoc',
  timestamp: new Date().toISOString(),
  env:       env.NODE_ENV,
}))

// Auth
await app.register(authRoutes,         { prefix: '/api/auth' })

// Recursos principales — todos bajo /api/organizations/:orgId/...
await app.register(organizationRoutes, { prefix: '/api/organizations' })
await app.register(folderRoutes,       { prefix: '/api/organizations' })
await app.register(documentRoutes,     { prefix: '/api/organizations' })
await app.register(labelRoutes,        { prefix: '/api/organizations' })
await app.register(approvalRoutes,     { prefix: '/api/organizations' })

// Notificaciones
await app.register(notificationRoutes, { prefix: '/api/notifications' })

// ─── Arranque ─────────────────────────────────────────────────────────────────

const start = async () => {
  try {
    // Verificar conexiones antes de aceptar tráfico
    await testConnection()
    await testRedisConnection()

    // Arrancar workers y cron de caducidades
    await scheduleRecurringJobs()

    // Arrancar WebSocket server sobre el mismo httpServer
    createWsServer(httpServer)
    app.log.info('WebSocket server activo en ws://0.0.0.0:' + env.PORT + '/ws')

    // Arrancar Fastify — como usamos serverFactory, listen solo
    // configura el puerto, no crea un servidor nuevo
    await app.listen({ port: env.PORT, host: '0.0.0.0' })

  } catch (err) {
    app.log.error(err as Error, 'Error al arrancar el servidor')
    process.exit(1)
  }
}

start()