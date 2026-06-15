// backend/app/ws/notifications.service.ts

// Crea notificaciones en la BD y las envía por WebSocket si el usuario
// está conectado. Si no lo está, la notificación queda en la BD
// para cuando vuelva a conectarse.

import { sql }         from '../../db/client.js'
import { sendToUser }  from './ws.service.js'

//  Tipos 

type NotificationType =
  | 'approval_request'
  | 'approval_result'
  | 'document_shared'
  | 'expiry_warning'
  | 'mention'

interface CreateNotificationArgs {
  userId:  string
  orgId:   string
  type:    NotificationType
  title:   string
  body?:   string
  payload?: Record<string, unknown>
}

//  Crear y enviar notificación 

export async function createNotification(args: CreateNotificationArgs): Promise<void> {
  const { userId, orgId, type, title, body, payload } = args

  // 1. Guardar en la BD siempre
  // Así el usuario puede ver notificaciones antiguas aunque
  // no estuviera conectado cuando se generaron
  const result = await sql`
    INSERT INTO notifications (user_id, org_id, type, title, body, payload)
    VALUES (
      ${userId}, ${orgId}, ${type}, ${title},
      ${body    ?? null},
      ${payload ? JSON.stringify(payload) : null}::jsonb
    )
    RETURNING id
  `
  const notification = result[0] as { id: string } | undefined

  // 2. Intentar enviar por WebSocket si el usuario está conectado
  // Si no está conectado, sendToUser devuelve false y la notificación
  // quedará en la BD para leerla después
  sendToUser(userId, {
    type: 'notification',
    payload: {
      id:      notification?.id,
      type,
      title,
      body,
      payload,
      read:    false,
      createdAt: new Date().toISOString(),
    },
  })
}

//  Obtener notificaciones del usuario 

export async function getUserNotifications(
  userId: string,
  limit   = 20,
  unreadOnly = false
): Promise<unknown[]> {
  const result = await sql`
    SELECT id, type, title, body, payload, read, created_at
    FROM notifications
    WHERE user_id = ${userId}
      AND (${unreadOnly} = false OR read = false)
    ORDER BY created_at DESC
    LIMIT ${limit}
  `
  return result as unknown[]
}

//  Marcar como leídas 

export async function markAsRead(
  userId:          string,
  notificationIds: string[]
): Promise<void> {
  await sql`
    UPDATE notifications
    SET read = true
    WHERE user_id = ${userId}
      AND id = ANY(${notificationIds}::uuid[])
  `
}

export async function markAllAsRead(userId: string): Promise<void> {
  await sql`
    UPDATE notifications SET read = true
    WHERE user_id = ${userId} AND read = false
  `
}

//  Helpers para tipos específicos 
// Funciones de conveniencia para los casos de uso más comunes

export async function notifyApprovalRequest(args: {
  reviewerId:    string
  orgId:         string
  documentTitle: string
  documentId:    string
  submittedBy:   string
}): Promise<void> {
  await createNotification({
    userId:  args.reviewerId,
    orgId:   args.orgId,
    type:    'approval_request',
    title:   'Tienes un documento pendiente de revisión',
    body:    `"${args.documentTitle}" está esperando tu aprobación.`,
    payload: {
      documentId:  args.documentId,
      submittedBy: args.submittedBy,
    },
  })
}

export async function notifyApprovalResult(args: {
  submitterId:   string
  orgId:         string
  documentTitle: string
  documentId:    string
  result:        'approved' | 'rejected'
  reviewerName:  string
  comment?:      string
}): Promise<void> {
  await createNotification({
    userId:  args.submitterId,
    orgId:   args.orgId,
    type:    'approval_result',
    title:   args.result === 'approved'
      ? `Tu documento ha sido aprobado ✓`
      : `Tu documento ha sido rechazado`,
    body:    args.comment,
    payload: {
      documentId:   args.documentId,
      result:       args.result,
      reviewerName: args.reviewerName,
    },
  })
}

export async function notifyDocumentShared(args: {
  recipientId:   string
  orgId:         string
  documentTitle: string
  documentId:    string
  sharedBy:      string
}): Promise<void> {
  await createNotification({
    userId:  args.recipientId,
    orgId:   args.orgId,
    type:    'document_shared',
    title:   `${args.sharedBy} ha compartido un documento contigo`,
    body:    `"${args.documentTitle}"`,
    payload: {
      documentId: args.documentId,
      sharedBy:   args.sharedBy,
    },
  })
}