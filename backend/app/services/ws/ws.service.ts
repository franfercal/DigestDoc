// backend/app/ws/ws.service.ts

// Gestiona las conexiones WebSocket activas y el puente con Redis pub/sub.
// Los workers publican en Redis y este servicio reenvía al cliente correcto.

import { WebSocketServer, WebSocket } from 'ws'
import { IncomingMessage }            from 'http'
import { verifyAccessToken }          from '../auth.service.js'
import { Redis }                       from 'ioredis'

//  Tipos 

interface WsClient {
  ws:     WebSocket
  userId: string
  orgId:  string | null
}

type WsMessage = {
  type:    string
  payload: unknown
}

//  Estado global de conexiones 
// Map de userId → WebSocket activo.
// Si el usuario tiene varias pestañas abiertas, la última conexión
// sobrescribe la anterior — simplificación válida para desarrollo.

const clients = new Map<string, WsClient>()

//  Servidor WebSocket 

export function createWsServer(server: import('http').Server): WebSocketServer {
  const wss = new WebSocketServer({ server, path: '/ws' })
  // Montamos el WS sobre el mismo servidor HTTP de Fastify
  // en la ruta /ws para no necesitar un puerto adicional

  wss.on('connection', async (ws: WebSocket, req: IncomingMessage) => {
    // 1. Autenticar la conexión via query param token
    // El frontend conecta así: new WebSocket('ws://localhost:3000/ws?token=eyJ...')
    const url    = new URL(req.url ?? '', 'ws://localhost')
    const token  = url.searchParams.get('token')

    if (!token) {
      ws.close(4001, 'Token requerido')
      return
    }

    let payload: ReturnType<typeof verifyAccessToken>
    try {
      payload = verifyAccessToken(token)
    } catch {
      ws.close(4001, 'Token inválido o expirado')
      return
    }

    const userId = payload.sub
    const orgId  = payload.orgId

    // 2. Registrar la conexión
    clients.set(userId, { ws, userId, orgId })
    console.log(`WS: usuario ${userId} conectado (${clients.size} conexiones activas)`)

    // 3. Enviar confirmación de conexión
    send(ws, { type: 'connected', payload: { userId, message: 'Conexión establecida' } })

    // 4. Gestionar mensajes entrantes del cliente
    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data.toString()) as WsMessage
        handleClientMessage(userId, msg)
      } catch {
        // Ignorar mensajes malformados
      }
    })

    // 5. Limpiar al desconectar
    ws.on('close', () => {
      clients.delete(userId)
      console.log(`WS: usuario ${userId} desconectado (${clients.size} conexiones activas)`)
    })

    ws.on('error', (err) => {
      console.error(`WS error usuario ${userId}:`, err.message)
      clients.delete(userId)
    })
  })

  // 6. Suscribirse a Redis pub/sub para recibir mensajes de los workers
  subscribeToRedisChannels()

  // 7. Ping periódico para mantener conexiones vivas
  // Los proxies y load balancers cierran conexiones inactivas tras ~60s
  setInterval(() => {
    clients.forEach(({ ws, userId }) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.ping()
      } else {
        clients.delete(userId)
      }
    })
  }, 30_000) // cada 30 segundos

  return wss
}

//  Enviar mensaje a un usuario específico 

export function sendToUser(userId: string, message: WsMessage): boolean {
  const client = clients.get(userId)
  if (!client || client.ws.readyState !== WebSocket.OPEN) {
    return false
    // false indica que el usuario no está conectado
    // En ese caso, la notificación se guarda en la tabla notifications de la BD
  }
  send(client.ws, message)
  return true
}

//  Enviar mensaje a todos los miembros de una org 

export function sendToOrg(orgId: string, message: WsMessage): number {
  let count = 0
  clients.forEach(({ ws, orgId: clientOrgId }) => {
    if (clientOrgId === orgId && ws.readyState === WebSocket.OPEN) {
      send(ws, message)
      count++
    }
  })
  return count
}

//  Suscripción a canales Redis 
// Los workers publican en Redis y este servicio reenvía al cliente correcto.
// Usamos una conexión Redis separada para pub/sub
// (la misma conexión no puede usarse para comandos y suscripciones)

function subscribeToRedisChannels(): void {
  const subscriber = new Redis(process.env.REDIS_URL ?? 'redis://localhost:6379')

  // Suscribirse con patrón: captura todos los canales user:*
  subscriber.psubscribe('user:*', (err?: Error | null) => {
    if (err) console.error('Redis psubscribe error:', err.message)
    else console.log('WS: suscrito a canales Redis user:*')
  })

  subscriber.on('pmessage', (_pattern: string, channel: string, message: string) => {
    // channel tiene el formato: user:{userId}:{eventType}
    // Ejemplos: user:abc123:export | user:abc123:notification
    const parts  = channel.split(':')
    const userId = parts[1]
    const event  = parts[2] ?? 'message'

    try {
      const payload = JSON.parse(message) as unknown
      sendToUser(userId, { type: event, payload })
    } catch {
      console.error('WS: error parseando mensaje Redis:', message)
    }
  })

  subscriber.on('error', (err: Error) => {
    console.error('WS Redis subscriber error:', err.message)
  })
}

//  Gestionar mensajes del cliente 

function handleClientMessage(userId: string, msg: WsMessage): void {
  switch (msg.type) {
    case 'ping':
      // El cliente puede enviar pings propios para verificar la conexión
      sendToUser(userId, { type: 'pong', payload: { timestamp: Date.now() } })
      break

    case 'mark_notification_read':
      // El cliente marca una notificación como leída
      // Actualizamos la BD de forma asíncrona
      import('../../db/client.js').then(({ sql }) => {
        const { notificationId } = msg.payload as { notificationId: string }
        sql`
          UPDATE notifications SET read = true
          WHERE id = ${notificationId} AND user_id = ${userId}
        `.catch(console.error)
      })
      break

    default:
      // Tipo de mensaje desconocido — ignorar silenciosamente
      break
  }
}

//  Helper interno 

function send(ws: WebSocket, message: WsMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(message))
  }
}