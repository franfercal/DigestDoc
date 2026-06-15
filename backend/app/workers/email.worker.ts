// backend/app/workers/email.worker.ts

// Envía emails transaccionales usando Resend.
// Soporta 4 tipos: share_notification, expiry_warning, approval_request y approval_result.

import { Worker, Job } from 'bullmq'
import { Resend }      from 'resend'
import { redis }       from '../config/redis.js'
import type { EmailJobData } from '../jobs/queues.js'

// Resend se inicializa con la API key del .env
// Añadir al env.ts: RESEND_API_KEY: z.string({ error: 'RESEND_API_KEY es obligatoria' })
const resend = new Resend(process.env.RESEND_API_KEY)

//  Plantillas de email 

function buildEmailContent(type: EmailJobData['type'], payload: Record<string, unknown>): {
  subject: string
  html:    string
} {
  switch (type) {
    case 'share_notification':
      return {
        subject: `${payload.sharedBy} ha compartido un documento contigo`,
        html: `
          <h2>Documento compartido</h2>
          <p><strong>${payload.sharedBy}</strong> ha compartido el documento
          <strong>"${payload.documentTitle}"</strong> contigo.</p>
          <p><a href="${payload.documentUrl}">Ver documento</a></p>
        `,
      }

    case 'expiry_warning':
      return {
        subject: `El documento "${payload.documentTitle}" caduca en ${payload.daysLeft} días`,
        html: `
          <h2>Aviso de caducidad</h2>
          <p>El documento <strong>"${payload.documentTitle}"</strong>
          caducará en <strong>${payload.daysLeft} días</strong>.</p>
          <p><a href="${payload.documentUrl}">Ver documento</a></p>
        `,
      }

    case 'approval_request':
      return {
        subject: `Tienes un documento pendiente de revisión`,
        html: `
          <h2>Solicitud de aprobación</h2>
          <p><strong>${payload.submittedBy}</strong> ha enviado el documento
          <strong>"${payload.documentTitle}"</strong> para tu revisión.</p>
          ${payload.comment ? `<p>Comentario: "${payload.comment}"</p>` : ''}
          <p><a href="${payload.reviewUrl}">Revisar documento</a></p>
        `,
      }

    case 'approval_result':
      return {
        subject: `Tu documento ha sido ${payload.result === 'approved' ? 'aprobado' : 'rechazado'}`,
        html: `
          <h2>Resultado de aprobación</h2>
          <p>El documento <strong>"${payload.documentTitle}"</strong> ha sido
          <strong>${payload.result === 'approved' ? 'aprobado ✓' : 'rechazado ✗'}</strong>
          por ${payload.reviewerName}.</p>
          ${payload.comment ? `<p>Motivo: "${payload.comment}"</p>` : ''}
          <p><a href="${payload.documentUrl}">Ver documento</a></p>
        `,
      }
  }
}

//  Worker 

export const emailWorker = new Worker<EmailJobData>(
  'email',
  async (job: Job<EmailJobData>) => {
    const { type, to, payload } = job.data

    const { subject, html } = buildEmailContent(type, payload)

    await resend.emails.send({
      from: 'DigestDoc <no-reply@digestdoc.app>',
      to,
      subject,
      html,
    })

    job.log(`Email enviado a ${to}: ${subject}`)
    return { to, type }
  },
  {
    connection: redis,
    concurrency: 5,
    limiter: {
      max:      10,
      duration: 1000,
      // Máximo 10 emails por segundo — límite estándar de Resend en plan gratuito
    },
  }
)

emailWorker.on('completed', (job) => console.log(`Email enviado: job ${job.id}`))
emailWorker.on('failed',    (job, err) => console.error(`Email fallido: job ${job?.id}`, err.message))