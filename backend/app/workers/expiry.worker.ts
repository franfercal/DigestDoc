// backend/app/workers/expiry.worker.ts

// Cron job que se ejecuta cada día a las 08:00.
// Busca documentos caducados, los marca como 'expired',
// envía avisos de los que van a caducar en 7 días,
// y revoca permisos temporales expirados.

import { Worker, Job } from 'bullmq'
import { redis }       from '../config/redis.js'
import { sql }         from '../db/client.js'
import { emailQueue }  from '../jobs/queues.js'

export const expiryWorker = new Worker(
  'expiry',
  async (job: Job) => {
    job.log('Comprobación de caducidades iniciada')

    const [expired, warnings, revokedPerms] = await Promise.all([
      markExpiredDocuments(),
      sendExpiryWarnings(),
      revokeExpiredPermissions(),
    ])

    job.log(`Resultado: ${expired} documentos expirados, ${warnings} avisos enviados, ${revokedPerms} permisos revocados`)
    return { expired, warnings, revokedPerms }
  },
  { connection: redis, concurrency: 1 }
)

// Tareas 

async function markExpiredDocuments(): Promise<number> {
  // Buscar documentos con expires_at pasado que no estén ya marcados
  const result = await sql`
    UPDATE documents
    SET status = 'expired', updated_at = now()
    WHERE expires_at <= now()
      AND status NOT IN ('expired', 'deleted')
    RETURNING id, title, org_id
  `
  const docs = result as unknown as { id: string; title: string; orgId: string }[]

  // Registrar en audit_logs
  for (const doc of docs) {
    await sql`
      INSERT INTO audit_logs (org_id, action, resource_type, resource_id, result, resolution_level)
      VALUES (${doc.orgId}, 'document_expired', 'document', ${doc.id}, 'allowed', 'system')
    `
  }

  return docs.length
}

async function sendExpiryWarnings(): Promise<number> {
  // Documentos que caducan en los próximos 7 días
  const result = await sql`
    SELECT
      d.id, d.title, d.expires_at, d.org_id,
      u.email as owner_email, u.name as owner_name
    FROM documents d
    JOIN users u ON u.id = d.owner_id
    WHERE d.expires_at BETWEEN now() AND now() + interval '7 days'
      AND d.status NOT IN ('expired', 'deleted')
  `
  const docs = result as unknown as {
    id:         string
    title:      string
    expiresAt:  string
    orgId:      string
    ownerEmail: string
    ownerName:  string
  }[]

  for (const doc of docs) {
    const expiresDate = new Date(doc.expiresAt)
    const daysLeft    = Math.ceil(
      (expiresDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    )

    await emailQueue.add('email', {
      type:    'expiry_warning',
      to:      doc.ownerEmail,
      subject: '',  // buildEmailContent lo genera
      payload: {
        documentTitle: doc.title,
        documentUrl:   `https://app.digestdoc.com/docs/${doc.id}`,
        daysLeft,
      },
    })
  }

  return docs.length
}

async function revokeExpiredPermissions(): Promise<number> {
  // Revocar permisos de documento caducados
  const docPerms = await sql`
    DELETE FROM document_permissions
    WHERE expires_at <= now()
    RETURNING id
  `

  // Revocar permisos de carpeta caducados
  const folderPerms = await sql`
    DELETE FROM folder_permissions
    WHERE expires_at <= now()
    RETURNING id
  `

  // Revocar conjuntos de permisos personalizados caducados
  const customPerms = await sql`
    DELETE FROM custom_permission_grants
    WHERE expires_at <= now()
    RETURNING id
  `

  return (
    (docPerms as unknown[]).length +
    (folderPerms as unknown[]).length +
    (customPerms as unknown[]).length
  )
}

expiryWorker.on('completed', (job) => console.log(`Comprobación de caducidades completada: job ${job.id}`))
expiryWorker.on('failed',    (job, err) => console.error(`Comprobación de caducidades fallida: job ${job?.id}`, err.message))