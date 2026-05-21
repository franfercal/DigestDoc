// backend/app/server.ts
import Fastify from 'fastify';
import { testConnection } from './db/client.js';
const app = Fastify({
    logger: true
});
app.get('/health', async () => {
    return { status: 'ok', project: 'DigestDoc' };
});
const start = async () => {
    try {
        await testConnection();
        await app.listen({ port: 3000, host: '0.0.0.0' });
    }
    catch (err) {
        app.log.error(err, 'Error al arrancar el servidor');
        process.exit(1);
    }
};
start();
//# sourceMappingURL=server.js.map