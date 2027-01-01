/** Telefonga o‘rnatiladigan ilova uchun xizmat ishchisi (sw.js): yig‘ilgan har bir faylning xeshi yoziladi, shuning uchun yangilanishda faqat o‘zgargan fayllar qayta yuklanadi. Faqat "pages" rejimida. */
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const SW = (files, core) => `const F = ${JSON.stringify(files)}, ASOS = ${JSON.stringify(core)}, C = 'oyin-ustaxonasi-ilova'
const key = f => new URL(f + '?x=' + F[f], self.registration.scope).href, home = 'index.html'
const take = async f => { const c = await caches.open(C), had = await c.match(key(f)); if (had) return had; const r = await fetch(new URL(f, self.registration.scope), { cache: 'no-cache' }); if (r.ok && r.status === 200) await c.put(key(f), r.clone()); return r }
self.addEventListener('install', e => e.waitUntil((async () => { for (let i = 0; i < ASOS.length; i += 6) { const L = await Promise.all(ASOS.slice(i, i + 6).map(take)); if (L.some(r => !r.ok)) throw new Error('yuklanmadi') } })()))
self.addEventListener('activate', e => e.waitUntil((async () => { const c = await caches.open(C), ok = new Set(Object.keys(F).map(key)); for (const q of await c.keys()) if (!ok.has(q.url)) await c.delete(q); await self.clients.claim() })()))
self.addEventListener('message', e => {
  if (e.data === 'almash') return void self.skipWaiting()
  // O‘rnatilgan ilova: qolgan modellar ham sekin yuklab olinadi, keyin internetsiz ham o‘ynaladi
  if (e.data?.hammasi) e.waitUntil((async () => { for (const f of Object.keys(F)) if (f.startsWith('sounds/') || f.endsWith(e.data.hammasi + '.bin')) try { await take(f) } catch { return } })())
})
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url), S = new URL(self.registration.scope); if (e.request.method !== 'GET' || u.origin !== S.origin || !u.pathname.startsWith(S.pathname)) return
  const f = decodeURIComponent(u.pathname.slice(S.pathname.length)) || home; if (F[f]) e.respondWith(take(f)); else if (e.request.mode === 'navigate') e.respondWith(take(home))
})
`
export const ilovaPlugin = on => ({
  name: 'ilova', apply: 'build', transformIndexHtml: () => on ? [{ tag: 'link', attrs: { rel: 'manifest', href: './manifest.webmanifest' }, injectTo: 'head' }, { tag: 'link', attrs: { rel: 'apple-touch-icon', href: './belgi/192.png' }, injectTo: 'head' }, { tag: 'link', attrs: { rel: 'icon', href: './belgi/192.png' }, injectTo: 'head' }] : [],
  writeBundle(o) {
    if (!on) return; const dir = o.dir, files = {}
    for (const d of readdirSync(dir, { recursive: true, withFileTypes: true })) if (d.isFile()) { const p = join(d.parentPath, d.name), k = p.slice(dir.length + 1).replaceAll('\\\\', '/'); if (k !== 'sw.js') files[k] = createHash('sha1').update(readFileSync(p)).digest('hex').slice(0, 10) }
    writeFileSync(join(dir, 'sw.js'), SW(files, Object.keys(files).filter(f => !f.startsWith('models/') && !f.startsWith('sounds/'))))
  },
})
