// backend/app/db/client.ts
import postgres from 'postgres';
import { env } from '../config/env.js';
export const sql = postgres(env.DATABASE_URL, {
    max: 10, // máximo de conexiones en el pool
    idle_timeout: 20, // cerrar conexiones inactivas tras 20s
    connect_timeout: 10, // timeout al conectar (segundos)
    // Convertir snake_case DB → camelCase JS automáticamente
    // created_at → createdAt, org_id → orgId
    transform: {
        column: {
            from: postgres.camel.column.from,
            to: postgres.camel.column.to,
        },
    },
});
export async function testConnection() {
    try {
        await sql `SELECT 1 AS ok`;
        console.log('PostgreSQL: conexión verificada');
    }
    catch (err) {
        console.error('PostgreSQL no disponible:', err.message);
        throw err; // re-lanzar para que start() falle
    }
}
export default sql;
//# sourceMappingURL=client.js.map