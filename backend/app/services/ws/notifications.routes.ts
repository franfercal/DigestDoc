// backend/app/ws/notifications.routes.ts

// Endpoints REST para gestionar notificaciones.
// La entrega en tiempo real va por WebSocket — estas rutas son para
// cargar el histórico y marcar como leídas.

import { FastifyInstance } from 'fastify'
import { authenticate }    from '../../middleware/auth.middleware.js'
import {
  getUserNotifications,
  markAsRead,
  markAllAsRead,
} from './notifications.service.js'

export async function notificationRoutes(app: FastifyInstance): Promise<void> {

  //  GET /api/notifications 
  // Carga las notificaciones del usuario. El frontend las muestra
  // en el panel de notificaciones al cargar la app.

  app.get('/', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const query = request.query as { limit?: string; unread?: string }
    const limit      = query.limit  ? parseInt(query.limit)  : 20
    const unreadOnly = query.unread === 'true'

    const notifications = await getUserNotifications(
      request.user.id, limit, unreadOnly
    )

    return reply.send({ data: notifications, total: notifications.length })
  })

  //  PATCH /api/notifications/read-all 

  app.patch('/read-all', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    await markAllAsRead(request.user.id)
    return reply.send({ message: 'Todas las notificaciones marcadas como leídas.' })
  })

  //  PATCH /api/notifications/read 
  
  app.patch('/read', {
    preHandler: [authenticate],
  }, async (request, reply) => {
    const { ids } = request.body as { ids: string[] }
    if (!Array.isArray(ids) || ids.length === 0) {
      throw Object.assign(
        new Error('Debes enviar un array de IDs.'),
        { statusCode: 400 }
      )
    }
    await markAsRead(request.user.id, ids)
    return reply.send({ message: 'Notificaciones marcadas como leídas.' })
  })
}