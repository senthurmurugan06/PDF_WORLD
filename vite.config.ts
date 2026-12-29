import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from "path"
import { libreOfficeServerPlugin } from './vite-plugin-libreoffice.js'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), libreOfficeServerPlugin()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  // Pre-bundle the heavy document/AI libraries at dev-server start so
  // the first tool open in `npm run dev` does not stall while Vite
  // discovers and optimizes them one by one.
  optimizeDeps: {
    include: [
      'pdfjs-dist',
      'pdf-lib',
      'tesseract.js',
      'xlsx',
      'mammoth',
      'docx',
      'pptxgenjs',
      'fabric',
      'jspdf',
      'html2canvas',
      'framer-motion',
      '@supabase/supabase-js',
      'recharts',
      'chart.js',
    ],
  },
  build: {
    // Modern evergreen browsers: smaller/faster output than the
    // conservative default target, no legacy transforms.
    target: 'es2022',
    modulePreload: { polyfill: false },
  },
  server: {
    // Transform the shell + tool page up front so the first navigation
    // in dev mode is not the slowest one.
    warmup: {
      clientFiles: ['./src/main.tsx', './src/pages/ToolTemplate.tsx'],
    },
    proxy: {
      '/api/convert': {
        target: 'http://localhost:8181',
        changeOrigin: true,
      },
      '/api/health': {
        target: 'http://localhost:8181',
        changeOrigin: true,
      },
      '/api/history': {
        target: 'http://localhost:8181',
        changeOrigin: true,
      },
    },
  },
})
