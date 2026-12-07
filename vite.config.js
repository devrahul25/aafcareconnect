import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path'
import fs from 'fs'

function pdfWorkerJsPlugin() {
  const workerPath = path.resolve(__dirname, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs')
  return {
    name: 'pdf-worker-js-mime-safe',
    configureServer(server) {
      server.middlewares.use('/assets/pdf.worker.min.js', (_req, res, next) => {
        if (!fs.existsSync(workerPath)) return next()
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8')
        fs.createReadStream(workerPath).pipe(res)
      })
    },
    generateBundle() {
      if (fs.existsSync(workerPath)) {
        this.emitFile({
          type: 'asset',
          fileName: 'assets/pdf.worker.min.js',
          source: fs.readFileSync(workerPath),
        })
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    pdfWorkerJsPlugin(),
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      }
    }
  }
});

