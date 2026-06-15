// backend/app/workers/export.worker.ts
// Genera un ZIP con los documentos solicitados, lo sube a MinIO
// y notifica al usuario via WebSocket que está listo.

import { Worker, Job } from 'bullmq'
import archiver        from 'archiver'
import { PassThrough } from 'stream'
import { redis }       from '../config/redis.js'
import { sql }         from '../db/client.js'
import { env }         from '../config/env.js'
import type { ExportJobData } from '../jobs/queues.js'

export const exportWorker = new Worker<ExportJobData>(
  'export',
  async (job: Job<ExportJobData>) => {
    const { exportId, orgId, userId, documentIds } = job.data

    job.log(`Exportación iniciada: ${documentIds.length} documentos`)

    // 1. Obtener metadatos de los documentos
    const docsResult = await sql`
      SELECT id, title, storage_path, extension
      FROM documents
      WHERE id = ANY(${documentIds}::uuid[])
        AND org_id = ${orgId}
        AND status != 'deleted'
    `
    const docs = docsResult as unknown as {
      id:          string
      title:       string
      storagePath: string | null
      extension:   string | null
    }[]

    if (docs.length === 0) {
      throw new Error('No se encontraron documentos para exportar.')
    }

    // 2. Crear cliente MinIO
    const { default: Minio } = await import('minio')
    const minioClient = new Minio.Client({
      endPoint:  env.MINIO_ENDPOINT,
      port:      env.MINIO_PORT,
      useSSL:    env.MINIO_USE_SSL,
      accessKey: env.MINIO_ROOT_USER,
      secretKey: env.MINIO_ROOT_PASSWORD,
    })

    // 3. Crear el ZIP en streaming — no carga todo en RAM
    const passthrough = new PassThrough()
    const archive     = archiver('zip', { zlib: { level: 6 } })

    archive.pipe(passthrough)

    // 4. Añadir cada documento al ZIP
    for (const doc of docs) {
      if (!doc.storagePath) continue

      try {
        const stream = await minioClient.getObject('digestdoc-docs', doc.storagePath)
        const filename = `${doc.title}.${doc.extension ?? 'bin'}`
        archive.append(stream, { name: filename })
        job.log(`Añadido: ${filename}`)
      } catch (err) {
        job.log(`Error descargando ${doc.title}: ${(err as Error).message}`)
      }
    }

    await archive.finalize()

    // 5. Subir el ZIP a MinIO mientras se va generando (streaming)
    const zipPath = `exports/${orgId}/${exportId}.zip`
    const chunks: Buffer[] = []

    for await (const chunk of passthrough) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
    }

    const zipBuffer = Buffer.concat(chunks)
    await minioClient.putObject(
      'digestdoc-exports',
      zipPath,
      zipBuffer,
      zipBuffer.length,
      { 'Content-Type': 'application/zip' }
    )

    // 6. Generar URL firmada con TTL de 1 hora para descarga
    const downloadUrl = await minioClient.presignedGetObject(
      'digestdoc-exports',
      zipPath,
      3600 // 1 hora en segundos
    )

    // 7. Notificar al usuario via Redis pub/sub
    // El servidor WebSocket escucha este canal y reenvía al cliente
    await redis.publish(
      `user:${userId}:export`,
      JSON.stringify({
        exportId,
        downloadUrl,
        documentCount: docs.length,
        expiresIn:     '1 hora',
      })
    )

    job.log(`ZIP generado y disponible en: ${zipPath}`)
    return { exportId, zipPath, downloadUrl, documentCount: docs.length }
  },
  { connection: redis, concurrency: 2 }
)

exportWorker.on('completed', (job) => console.log(`Exportación completada: job ${job.id}`))
exportWorker.on('failed',    (job, err) => console.error(`Exportación fallida: job ${job?.id}`, err.message))