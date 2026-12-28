import {resolve} from 'node:path'
import {defineConfig} from 'vite'

export default defineConfig({
    build: {
        outDir: './dist',
        emptyOutDir: true,
        rollupOptions: {
            input: {
                main: resolve(__dirname, './index.html'),
                redirect: resolve(__dirname, './redirect/index.html'),
            }
        }
    },
    server: {
        port: 5173,
        host: true
    }
});
