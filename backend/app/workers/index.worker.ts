// backend/app/workers/index.worker.ts

// Indexa documentos en Elasticsearch para búsqueda full-text BM25.
// Si el documento ya existe en el índice, hace update en lugar de insert.

import { Worker, Job } from 'bullmq'
import axios           from 'axios'
import { redis }       from '../config/redis.js'
import type { IndexJobData } from '../jobs/queues.js'

const ES_URL    = 'http://localhost:9200'
const ES_INDEX  = 'documents'

export const indexWorker = new Worker<IndexJobData>(
  'index',
  async (job: Job<IndexJobData>) => {
    const { documentId, orgId, folderId, title, content, labelIds } = job.data

    job.log(`Indexando documento ${documentId} en Elasticsearch`)

    // Asegurar que el índice existe con el mapping correcto
    await ensureIndex()

    // Upsert: si existe actualiza, si no existe crea
    await axios.put(
      `${ES_URL}/${ES_INDEX}/_doc/${documentId}`,
      {
        documentId,
        orgId,
        folderId:  folderId ?? null,
        title,
        content,
        labelIds,
        indexedAt: new Date().toISOString(),
      },
      {
        headers: { 'Content-Type': 'application/json' },
        timeout: 15_000,
      }
    )

    job.log(`Documento ${documentId} indexado correctamente`)
    return { documentId }
  },
  { connection: redis, concurrency: 5 }
)

//  Helpers 

async function ensureIndex(): Promise<void> {
  try {
    await axios.put(
      `${ES_URL}/${ES_INDEX}`,
      {
        mappings: {
          properties: {
            documentId: { type: 'keyword' },
            orgId:      { type: 'keyword' },
            folderId:   { type: 'keyword' },
            labelIds:   { type: 'keyword' },
            title:      { type: 'text',    analyzer: 'spanish' },
            content:    { type: 'text',    analyzer: 'spanish' },
            indexedAt:  { type: 'date' },
            // analyzer: 'spanish' aplica stemming en español: "documentos" y "documento" se tratan como la misma palabra
          },
        },
      },
      { headers: { 'Content-Type': 'application/json' }, timeout: 10_000 }
    )
  } catch {
    // El índice ya existe — ignorar el error
  }
}

indexWorker.on('completed', (job) => console.log(`Indexado completado: job ${job.id}`))
indexWorker.on('failed',    (job, err) => console.error(`Indexado fallido: job ${job?.id}`, err.message))