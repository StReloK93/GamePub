import type { Server } from 'node:http'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
// @ts-expect-error oddiy .mjs fayl
import { attachOnline } from './server/online.mjs'

/** "npm run dev" ichida ham xonalar serveri ishlaydi. */
const online: Plugin = { name: 'online', configureServer(s) { if (s.httpServer) attachOnline(s.httpServer as Server) } }
// "artifact" rejimi: hammasi bitta HTML faylda (havola orqali telefonda ochish uchun).
export default defineConfig(({ mode }) => ({
  plugins: [vue(), tailwindcss(), online, ...(mode === 'artifact' ? [viteSingleFile()] : [])],
  build: { outDir: mode === 'artifact' ? 'dist-artifact' : 'dist', chunkSizeWarningLimit: 1500 },
}))
