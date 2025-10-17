import {dirname, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {defineConfig} from 'vite'

const __dirname = dirname(fileURLToPath(import.meta.url))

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
