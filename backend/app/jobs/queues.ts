// backend/app/jobs/queues.ts

import { Queue } from 'bullmq'
import { redis } from '../config/redis.js'
 
//  Definición de colas 
// Cada cola tiene un nombre único y una conexión a Redis.
// Los workers escuchan estas mismas colas para procesar los jobs.
 
const connection = redis
 
export const ocrQueue     = new Queue('ocr',      { connection })
export const previewQueue = new Queue('preview',  { connection })
export const vectorQueue  = new Queue('vectorize',{ connection })
export const indexQueue   = new Queue('index',    { connection })
export const emailQueue   = new Queue('email',    { connection })
export const exportQueue  = new Queue('export',   { connection })
export const expiryQueue  = new Queue('expiry',   { connection })
 
//  Tipos de jobs 
 
export interface OcrJobData {
  documentId:  string
  orgId:       string
  storagePath: string
  mimeType:    string
}
 
export interface PreviewJobData {
  documentId:  string
  orgId:       string
  storagePath: string
  mimeType:    string
}
 
export interface VectorizeJobData {
  documentId: string
  orgId:      string
  text:       string
}
 
export interface IndexJobData {
  documentId: string
  orgId:      string
  folderId:   string | null
  title:      string
  content:    string
  labelIds:   string[]
}
 
export interface EmailJobData {
  type:       'share_notification' | 'expiry_warning' | 'approval_request' | 'approval_result'
  to:         string
  subject:    string
  payload:    Record<string, unknown>
}
 
export interface ExportJobData {
  exportId:    string
  orgId:       string
  userId:      string
  documentIds: string[]
}
 
//  Helper para encolar tras subir un documento 
// Se llama desde document.routes.ts después de guardar el archivo en MinIO.
// Encola OCR y Preview automáticamente.
 
export async function enqueueDocumentProcessing(data: {
  documentId:  string
  orgId:       string
  storagePath: string
  mimeType:    string
  folderId:    string | null
  title:       string
}): Promise<void> {
  await ocrQueue.add('ocr', {
    documentId:  data.documentId,
    orgId:       data.orgId,
    storagePath: data.storagePath,
    mimeType:    data.mimeType,
  })
 
  await previewQueue.add('preview', {
    documentId:  data.documentId,
    orgId:       data.orgId,
    storagePath: data.storagePath,
    mimeType:    data.mimeType,
  })
}