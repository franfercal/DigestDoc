// backend/app/workers/preview.worker.ts

// Genera thumbnails (200px y 600px) con sharp y previews HTML para DOCX
// usando Gotenberg (puerto 3002). Fallback a LibreOffice headless si Gotenberg
// no responde.

import { Worker, Job }    from 'bullmq'
import axios              from 'axios'
import sharp              from 'sharp'
import FormData           from 'form-data'
import { exec }           from 'child_process'
import { promisify }      from 'util'
import { writeFile, readFile, unlink, mkdtemp } from 'fs/promises'
import { tmpdir }         from 'os'
import { join }           from 'path'
import { redis }          from '../config/redis.js'
import { sql }            from '../db/client.js'
import { env }            from '../config/env.js'
import type { PreviewJobData } from '../jobs/queues.js'

const execAsync     = promisify(exec)
const GOTENBERG_URL = 'http://localhost:3002'
const BUCKET_THUMBS = 'digestdoc-thumbnails'
const BUCKET_PREV   = 'digestdoc-previews'

export const previewWorker = new Worker<PreviewJobData>(
  'preview',
  async (job: Job<PreviewJobData>) => {
    const { documentId, orgId, storagePath, mimeType } = job.data

    job.log(`Preview iniciado para documento ${documentId}`)

    // 1. Descargar archivo de MinIO
    const fileBuffer = await downloadFromMinio(storagePath)

    const isImage = mimeType.startsWith('image/')
    const isPdf   = mimeType === 'application/pdf'
    const isDocx  = mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

    let thumbnailPath: string | null = null
    let previewPath:   string | null = null

    // 2. Thumbnail 200px — para imágenes y PDFs
    if (isImage || isPdf) {
      const thumbBuffer = await generateThumbnail(fileBuffer, mimeType, 200)
      if (thumbBuffer) {
        thumbnailPath = `${orgId}/${documentId}/thumbnail_200.webp`
        await uploadToMinio(BUCKET_THUMBS, thumbnailPath, thumbBuffer, 'image/webp')
      }
    }

    // 3. Preview 600px — para imágenes y PDFs
    if (isImage || isPdf) {
      const prevBuffer = await generateThumbnail(fileBuffer, mimeType, 600)
      if (prevBuffer) {
        previewPath = `${orgId}/${documentId}/preview_600.webp`
        await uploadToMinio(BUCKET_PREV, previewPath, prevBuffer, 'image/webp')
      }
    }

    // 4. Conversión DOCX → HTML via Gotenberg
    if (isDocx) {
      const htmlContent = await convertDocxToHtml(fileBuffer, documentId)
      if (htmlContent) {
        previewPath = `${orgId}/${documentId}/preview.html`
        await uploadToMinio(BUCKET_PREV, previewPath, Buffer.from(htmlContent), 'text/html')
      }
    }

    // 5. Actualizar paths en la BD
    if (thumbnailPath || previewPath) {
      await sql`
        UPDATE documents SET
          thumbnail_path = COALESCE(${thumbnailPath}, thumbnail_path),
          preview_path   = COALESCE(${previewPath},   preview_path),
          updated_at     = now()
        WHERE id = ${documentId}
      `
    }

    job.log(`Preview completado — thumbnail: ${thumbnailPath}, preview: ${previewPath}`)
    return { documentId, thumbnailPath, previewPath }
  },
  { connection: redis, concurrency: 3 }
)

// Helpers 

async function generateThumbnail(
  buffer:   Buffer,
  mimeType: string,
  width:    number
): Promise<Buffer | null> {
  try {
    if (mimeType.startsWith('image/')) {
      return await sharp(buffer)
        .resize(width, null, { withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer()
    }

    if (mimeType === 'application/pdf') {
      // Rasterizar primera página del PDF con pdf-poppler
      const tempDir  = await mkdtemp(join(tmpdir(), 'digestdoc-'))
      const pdfPath  = join(tempDir, 'input.pdf')
      const pngPath  = join(tempDir, 'input-1.png')

      await writeFile(pdfPath, buffer)
      await execAsync(`pdftoppm -r 150 -f 1 -l 1 -png ${pdfPath} ${join(tempDir, 'input')}`)

      const pngBuffer = await readFile(pngPath)
      await unlink(pdfPath).catch(() => {})
      await unlink(pngPath).catch(() => {})

      return await sharp(pngBuffer)
        .resize(width, null, { withoutEnlargement: true })
        .webp({ quality: 80 })
        .toBuffer()
    }

    return null
  } catch (err) {
    console.error('Error generando thumbnail:', (err as Error).message)
    return null
  }
}

async function convertDocxToHtml(buffer: Buffer, documentId: string): Promise<string | null> {
  // Intentar con Gotenberg primero
  try {
    const form = new FormData()
    form.append('files', buffer, {
      filename:    `${documentId}.docx`,
      contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    })

    const response = await axios.post(
      `${GOTENBERG_URL}/forms/libreoffice/convert`,
      form,
      {
        headers:      form.getHeaders(),
        responseType: 'arraybuffer',
        timeout:      30_000,
      }
    )

    return Buffer.from(response.data as ArrayBuffer).toString('utf-8')
  } catch (err) {
    console.warn('Gotenberg no disponible — usando LibreOffice headless como fallback')
  }

  // Fallback: LibreOffice headless
  try {
    const tempDir  = await mkdtemp(join(tmpdir(), 'digestdoc-'))
    const docxPath = join(tempDir, `${documentId}.docx`)

    await writeFile(docxPath, buffer)
    await execAsync(
      `libreoffice --headless --convert-to html --outdir ${tempDir} ${docxPath}`
    )

    const htmlPath = join(tempDir, `${documentId}.html`)
    const html     = await readFile(htmlPath, 'utf-8')

    await unlink(docxPath).catch(() => {})
    await unlink(htmlPath).catch(() => {})

    return html
  } catch (err) {
    console.error('LibreOffice fallback error:', (err as Error).message)
    return null
  }
}

async function downloadFromMinio(storagePath: string): Promise<Buffer> {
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

async function uploadToMinio(
  bucket:      string,
  path:        string,
  buffer:      Buffer,
  contentType: string
): Promise<void> {
  const { default: Minio } = await import('minio')
  const client = new Minio.Client({
    endPoint:  env.MINIO_ENDPOINT,
    port:      env.MINIO_PORT,
    useSSL:    env.MINIO_USE_SSL,
    accessKey: env.MINIO_ROOT_USER,
    secretKey: env.MINIO_ROOT_PASSWORD,
  })
  await client.putObject(bucket, path, buffer, buffer.length, { 'Content-Type': contentType })
}

previewWorker.on('completed', (job) => console.log(`Preview completado: job ${job.id}`))
previewWorker.on('failed',    (job, err) => console.error(`Preview fallido: job ${job?.id}`, err.message))