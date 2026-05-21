// backend/app/db/migrate.ts
import { readdir, readFile } from 'fs/promises'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'
import sql from '../client.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const MIGRATIONS_DIR = __dirname

export async function migrate(): Promise<void> {
    // Crear tabla de control si no existe (idempotente)
    await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id          SERIAL      PRIMARY KEY,
      name        TEXT        NOT NULL UNIQUE,
      executed_at TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `

    // Leer archivos .sql en orden numérico
    const files = (await readdir(MIGRATIONS_DIR))
        .filter(f => f.endsWith('.sql'))
        .sort()  // 001_ antes que 002_

    let executed = 0
    for (const file of files) {
        // Comprobar si ya se ejecutó
        const [existing] = await sql`
      SELECT id FROM schema_migrations WHERE name = ${file}
    `
        if (existing) continue  // ya ejecutada, saltar

        console.log(`⏳ Ejecutando migración: ${file}`)
        const sql_content = await readFile(join(MIGRATIONS_DIR, file), 'utf-8')

        // Ejecutar en transacción — si falla, rollback automático
        await sql.begin(async tx => {
            await tx.unsafe(sql_content)  // ejecutar SQL del archivo
            await tx`
        INSERT INTO schema_migrations (name) VALUES (${file})
      `
        })

        console.log(`${file} completada`)
        executed++
    }

    if (executed === 0) {
        console.log('Migraciones: todo actualizado, nada que ejecutar')
    } else {
        console.log(`${executed} migraciones ejecutadas`)
    }
}

migrate()
  .then(() => {
    console.log('Proceso de migración finalizado')
    process.exit(0)
  })
  .catch(err => {
    console.error('Error en migración:', err)
    process.exit(1)
  })