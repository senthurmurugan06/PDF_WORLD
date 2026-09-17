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
  server: {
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
