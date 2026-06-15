// backend/app/workers/workers.bootstrap.ts

// Importa y arranca todos los workers. Se llama desde server.ts
// para que los workers se inicien junto con el servidor.

import { expiryQueue } from '../jobs/queues.js'

export { ocrWorker }       from './ocr.worker.js'
export { previewWorker }   from './preview.worker.js'
export { vectorizeWorker } from './vectorize.worker.js'
export { indexWorker }     from './index.worker.js'
export { emailWorker }     from './email.worker.js'
export { exportWorker }    from './export.worker.js'
export { expiryWorker }    from './expiry.worker.js'

//  Programar el cron de caducidades 
// Se ejecuta cada día a las 08:00.
// upsertJobScheduler evita crear duplicados si el servidor reinicia.

export async function scheduleRecurringJobs(): Promise<void> {
  await expiryQueue.upsertJobScheduler(
    'daily-expiry-check',
    { pattern: '0 8 * * *' },  // cron: a las 08:00 cada día
    {
      name: 'check-expiry',
      data: {},
      opts: {
        removeOnComplete: 7,  // guardar los últimos 7 jobs completados
        removeOnFail:     30, // guardar los últimos 30 jobs fallidos
      },
    }
  )
  console.log('Cron de caducidades programado: cada día a las 08:00')
}