import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {defineConfig} from 'vite'

const rootDir = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig({
    build: {
        outDir: './dist',
        emptyOutDir: true,
        rollupOptions: {
            input: {
                main: resolve(rootDir, './index.html'),
                redirect: resolve(rootDir, './redirect/index.html'),
            }
        }
    },
    server: {
        port: 5173,
        host: true
    }
});
