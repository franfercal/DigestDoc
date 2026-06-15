// backend/app/workers/ocr.worker.ts

// Extrae texto  Apache Tika (puerto 9998).
// Si Tika devuelve texto vacío, hace fallback a tesseract.js.
// El texto extraído se guarda en documents.text_content y se encola
// para vectorización e indexación.

import { Worker, Job }   from 'bullmq'
import axios             from 'axios'
import { redis }         from '../config/redis.js'
import { sql }           from '../db/client.js'
import { env }           from '../config/env.js'
import { vectorQueue, indexQueue } from '../jobs/queues.js'
import type { OcrJobData }         from '../jobs/queues.js'

const TIKA_URL = 'http://localhost:9998'

//  Worker 

export const ocrWorker = new Worker<OcrJobData>(
  'ocr',
  async (job: Job<OcrJobData>) => {
    const { documentId, orgId, storagePath, mimeType } = job.data

    job.log(`OCR iniciado para documento ${documentId}`)

    // 1. Descargar el archivo de MinIO
    const fileBuffer = await downloadFromMinio(orgId, storagePath)

    // 2. Extraer texto con Tika
    let text = await extractWithTika(fileBuffer, mimeType)

    // 3. Fallback a Tesseract si Tika no extrajo nada
    if (!text || text.trim().length < 10) {
      job.log('Tika devolvió texto vacío — usando Tesseract como fallback')
      text = await extractWithTesseract(fileBuffer, mimeType)
    }

    // 4. Guardar el texto en la BD
    await sql`
      UPDATE documents
      SET text_content = ${text}, updated_at = now()
      WHERE id = ${documentId}
    `

    // 5. Encolar vectorización e indexación con el texto extraído
    if (text && text.trim().length > 0) {
      await vectorQueue.add('vectorize', {
        documentId,
        orgId,
        text,
      })

      // Obtener datos del documento para indexar
      const docResult = await sql`
        SELECT title, folder_id FROM documents WHERE id = ${documentId}
      `
      const doc = docResult[0] as { title: string; folderId: string | null } | undefined

      if (doc) {
        // Obtener etiquetas del documento
        const labelsResult = await sql`
          SELECT label_id FROM document_labels WHERE document_id = ${documentId}
        `
        const labelIds = (labelsResult as unknown as { labelId: string }[]).map(r => r.labelId)

        await indexQueue.add('index', {
          documentId,
          orgId,
          folderId:  doc.folderId,
          title:     doc.title,
          content:   text,
          labelIds,
        })
      }
    }

    job.log(`OCR completado — ${text?.length ?? 0} caracteres extraídos`)
    return { documentId, textLength: text?.length ?? 0 }
  },
  {
    connection: redis,
    concurrency: 2,
    // Procesar 2 documentos en paralelo como máximo
    // OCR es CPU-intensivo — más de 2 simultáneos degradaría el servidor
  }
)

//  Helpers 

async function downloadFromMinio(_orgId: string, storagePath: string): Promise<Buffer> {
  // Importamos el cliente MinIO aquí para evitar dependencias circulares
  const { default: Minio } = await import('minio')
  const client = new Minio.Client({
    endPoint:  env.MINIO_ENDPOINT,
    port:      env.MINIO_PORT,
    useSSL:    env.MINIO_USE_SSL,
    accessKey: env.MINIO_ROOT_USER,
    secretKey: env.MINIO_ROOT_PASSWORD,
  })

  const stream = await client.getObject('digestdoc-docs', storagePath)
  const chunks: Buffer[] = []
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk))
  }
  return Buffer.concat(chunks)
}

async function extractWithTika(buffer: Buffer, mimeType: string): Promise<string> {
  try {
    const response = await axios.put(
      `${TIKA_URL}/tika`,
      buffer,
      {
        headers: {
          'Content-Type': mimeType,
          'Accept':       'text/plain',
        },
        timeout: 30_000,
      }
    )
    return response.data as string
  } catch (err) {
    console.error('Tika error:', (err as Error).message)
    return ''
  }
}

async function extractWithTesseract(buffer: Buffer, mimeType: string): Promise<string> {
  // Solo aplicamos Tesseract a imágenes y PDFs escaneados
  const isImage = mimeType.startsWith('image/')
  const isPdf   = mimeType === 'application/pdf'
  if (!isImage && !isPdf) return ''

  try {
    const { createWorker } = await import('tesseract.js')
    const worker = await createWorker('spa+eng')
    // 'spa+eng' → español e inglés. Añadir más idiomas si necesario.
    const { data: { text } } = await worker.recognize(buffer)
    await worker.terminate()
    return text
  } catch (err) {
    console.error('Tesseract error:', (err as Error).message)
    return ''
  }
}

// Eventos de ciclo de vida del worker
ocrWorker.on('completed', (job) => {
  console.log(`OCR completado: job ${job.id}`)
})

ocrWorker.on('failed', (job, err) => {
  console.error(`OCR fallido: job ${job?.id}`, err.message)
})