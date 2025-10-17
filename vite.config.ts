import {defineConfig} from 'vite';

export default defineConfig({
    build: {
        outDir: './dist',
        emptyOutDir: true
    },
    server: {
        port: 5173,
        host: true,
        cors: {
            origin: '*',
            methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
            allowedHeaders: ['*'],
            exposedHeaders: ['*'],
            credentials: true,
        }
    }
});
