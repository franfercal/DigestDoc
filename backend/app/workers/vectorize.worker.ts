// backend/app/workers/vectorize.worker.ts

// Divide el texto en chunks de 512 tokens, genera embeddings con
// Ollama (nomic-embed-text, 768 dimensiones) y los almacena en Qdrant.

import { Worker, Job } from 'bullmq'
import axios           from 'axios'
import { redis }       from '../config/redis.js'
import { env }         from '../config/env.js'
import type { VectorizeJobData } from '../jobs/queues.js'

const OLLAMA_URL  = env.OLLAMA_BASE_URL
const QDRANT_URL  = 'http://localhost:6333'
const COLLECTION  = 'documents'
const CHUNK_SIZE  = 512   // tokens aproximados por chunk
const CHUNK_OVERLAP = 50  // solapamiento entre chunks para no perder contexto

export const vectorizeWorker = new Worker<VectorizeJobData>(
  'vectorize',
  async (job: Job<VectorizeJobData>) => {
    const { documentId, orgId, text } = job.data

    job.log(`Vectorización iniciada para documento ${documentId}`)

    // 1. Dividir el texto en chunks
    const chunks = splitIntoChunks(text, CHUNK_SIZE, CHUNK_OVERLAP)
    job.log(`${chunks.length} chunks generados`)

    // 2. Generar embeddings para cada chunk
    const embeddings: number[][] = []
    for (const chunk of chunks) {
      const embedding = await generateEmbedding(chunk)
      embeddings.push(embedding)
    }

    // 3. Asegurar que la colección existe en Qdrant
    await ensureQdrantCollection()

    // 4. Eliminar vectores anteriores del mismo documento
    // (en caso de re-vectorización tras edición)
    await deleteDocumentVectors(documentId)

    // 5. Insertar los nuevos vectores en Qdrant
    const points = chunks.map((chunk, i) => ({
      id:      `${documentId}-${i}`,
      // Qdrant necesita IDs numéricos o UUID — usamos un hash del documentId + índice
      vector:  embeddings[i],
      payload: {
        documentId,
        orgId,
        chunkIndex: i,
        text:       chunk,
        // El payload permite filtrar por orgId en las búsquedas semánticas:
        // solo devolver documentos de la organización del usuario
      },
    }))

    await axios.put(
      `${QDRANT_URL}/collections/${COLLECTION}/points`,
      { points },
      { headers: { 'Content-Type': 'application/json' }, timeout: 60_000 }
    )

    job.log(`Vectorización completada — ${points.length} vectores insertados`)
    return { documentId, chunks: points.length }
  },
  { connection: redis, concurrency: 1 }
  // concurrency: 1 — Ollama en CPU es lento; más de 1 simultáneo lo satura
)

//  Helpers 

function splitIntoChunks(text: string, chunkSize: number, overlap: number): string[] {
  // División simple por palabras — aproximación de tokens
  const words  = text.split(/\s+/).filter(Boolean)
  const chunks: string[] = []
  let i = 0

  while (i < words.length) {
    const chunk = words.slice(i, i + chunkSize).join(' ')
    chunks.push(chunk)
    i += chunkSize - overlap
  }

  return chunks.filter(c => c.trim().length > 0)
}

async function generateEmbedding(text: string): Promise<number[]> {
  const response = await axios.post(
    `${OLLAMA_URL}/api/embeddings`,
    {
      model:  env.OLLAMA_EMBED_MODEL,
      prompt: text,
    },
    { timeout: 30_000 }
  )
  return (response.data as { embedding: number[] }).embedding
}

async function ensureQdrantCollection(): Promise<void> {
  try {
    // Intentar crear la colección — si ya existe, Qdrant devuelve 409
    await axios.put(
      `${QDRANT_URL}/collections/${COLLECTION}`,
      {
        vectors: {
          size:     768,     // dimensiones de nomic-embed-text
          distance: 'Cosine',
          // Cosine similarity es el estándar para búsqueda semántica de texto
        },
      },
      { timeout: 10_000 }
    )
  } catch {
    // La colección ya existe — ignorar el error
  }
}

async function deleteDocumentVectors(documentId: string): Promise<void> {
  try {
    await axios.post(
      `${QDRANT_URL}/collections/${COLLECTION}/points/delete`,
      {
        filter: {
          must: [{ key: 'documentId', match: { value: documentId } }],
        },
      },
      { timeout: 10_000 }
    )
  } catch {
    // Si no hay vectores previos, ignorar el error
  }
}

vectorizeWorker.on('completed', (job) => console.log(`Vectorización completada: job ${job.id}`))
vectorizeWorker.on('failed',    (job, err) => console.error(`Vectorización fallida: job ${job?.id}`, err.message))