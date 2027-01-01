/** Shu kompyuterdagi saqlovlar bitta faylda ham turadi: oyin oynasi va oddiy brauzer bir xil kartalarni ko‘radi. Faqat shu kompyuterning o‘zidan ochiladi, telefonlar va do‘stlar bunga yetolmaydi. */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'

export const JOY = process.env.OYIN_JOY || (process.env.LOCALAPPDATA ? join(process.env.LOCALAPPDATA, 'OyinUstaxonasi') : join(homedir(), '.oyin-ustaxonasi'))
export const FAYL = join(JOY, 'saqlov.json')
/** Oyin oynasidagi “yopish” bosilganda chaqiriladi, tools/oyna.mjs qo‘yadi. Vite sozlama faylini alohida nusxa qilib yuklaydi, shuning uchun umumiy joyda turadi. */
export const oyna = globalThis.__oyna ??= { yop: null }
const own = q => /^(::1|127\.|::ffff:127\.)/.test(q.socket.remoteAddress ?? '') && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(q.headers.host ?? '') && (!q.headers.origin || q.headers.origin === `http://${q.headers.host}`)
export const saqlaPlugin = () => ({
  name: 'saqla',
  configureServer(s) {
    s.middlewares.use('/saqla', (q, r) => {
      const end = (c, t = '') => { r.statusCode = c; r.setHeader('Content-Type', 'application/json'); r.setHeader('Cache-Control', 'no-store'); r.end(t) }
      if (!own(q)) return end(403); if (q.method === 'GET') { try { return end(200, existsSync(FAYL) ? readFileSync(FAYL, 'utf8') : 'null') } catch { return end(500) } }
      if (q.method !== 'POST' || !q.headers['content-type']?.startsWith('application/json')) return end(405)
      if (q.url?.startsWith('/yop')) { end(204); setTimeout(() => oyna.yop?.(), 50); return }
      const B = []; let n = 0; q.on('data', b => { if ((n += b.length) < 4e7) B.push(b) }); q.on('end', () => { try { if (n >= 4e7) return end(413); const t = Buffer.concat(B).toString('utf8'), d = JSON.parse(t); if (typeof d?.at !== 'number') return end(400); mkdirSync(JOY, { recursive: true }); writeFileSync(FAYL + '.yangi', t); renameSync(FAYL + '.yangi', FAYL); end(204) } catch { end(500) } })
    })
  },
})
