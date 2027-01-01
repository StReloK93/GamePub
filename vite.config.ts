import { readdirSync, readFileSync } from 'node:fs'
import type { Server } from 'node:http'
import tailwindcss from '@tailwindcss/vite'
import vue from '@vitejs/plugin-vue'
import { defineConfig, type Plugin } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
// @ts-expect-error oddiy .mjs fayl
import { attachOnline } from './server/online.mjs'
// @ts-expect-error oddiy .mjs fayl
import { tilPlugin } from './tools/til.mjs'

// @ts-expect-error oddiy .mjs fayl
import { saqlaPlugin } from './tools/saqla.mjs'
// @ts-expect-error oddiy .mjs fayl
import { ilovaPlugin } from './tools/ilova.mjs'

/** "npm run dev" ichida ham xonalar serveri ishlaydi. */
const online: Plugin = { name: 'online', configureServer(s) { if (s.httpServer) attachOnline(s.httpServer as Server) } }
/** Ovozlar ham shunday joylanadi. */
const sounds = (on: boolean): Plugin => ({ name: 'sounds', resolveId: id => id === 'virtual:sounds' ? '\0sounds' : undefined, load: id => id === '\0sounds' ? `export default ${JSON.stringify(on ? Object.fromEntries(readdirSync('public/sounds').filter(f => f.endsWith('.mp3')).map(f => [f.slice(0, -4), readFileSync(`public/sounds/${f}`).toString('base64')])) : {})}` : undefined })
/** Havola uchun yengil modellar HTML ichiga joylanadi: telefonda qo‘shimcha yuklash kerak bo‘lmaydi. */
const light = (on: boolean): Plugin => ({
  name: 'light-models', resolveId: id => id === 'virtual:light-models' ? '\0light-models' : undefined,
  load: id => id === '\0light-models' ? `export default ${JSON.stringify(on ? Object.fromEntries(readdirSync('public/models').filter(f => f.endsWith('-l.bin')).map(f => [f.slice(0, -4), readFileSync(`public/models/${f}`).toString('base64')])) : {})}` : undefined,
})
// "artifact" rejimi: hammasi bitta HTML faylda (havola orqali telefonda ochish uchun).
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [tilPlugin(), vue(), tailwindcss(), online, saqlaPlugin(), ilovaPlugin(mode === 'pages'), light(mode === 'artifact'), sounds(mode === 'artifact'), ...(mode === 'artifact' ? [viteSingleFile()] : [])],
  build: { outDir: mode === 'artifact' ? 'dist-artifact' : mode === 'pages' ? 'dist-pages' : 'dist', chunkSizeWarningLimit: 1500 },
}))
