// backend/app/db/client.ts
import postgres from 'postgres'
import { env } from '../config/env.js'

export const sql = postgres(env.DATABASE_URL, {
    max: 10,
    idle_timeout: 20,
    connect_timeout: 10,   
    transform: {
        column: {
            from: postgres.camel.column.from,
            to: postgres.camel.column.to,
        },
    },
})

export async function testConnection(): Promise<void> {
    try {
        await sql`SELECT 1 AS ok`
        console.log('PostgreSQL: conexión verificada')
    } catch (err) {
        console.error('PostgreSQL no disponible:', (err as Error).message)
        throw err  // re-lanzar para que start() falle
    }
}

export default sql