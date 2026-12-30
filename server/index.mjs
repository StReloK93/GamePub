// Tayyor dasturni tarqatadi: npm run build, keyin npm start. Hostingga ham shu qo‘yiladi (PORT o‘zgaruvchisi bilan).
import { readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { attachOnline, lanAddresses } from './online.mjs'

const root = fileURLToPath(new URL('../dist', import.meta.url)), port = Number(process.env.PORT ?? 5180)
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.svg': 'image/svg+xml' }
const server = createServer(async (req, res) => {
  try {
    const p = normalize(join(root, decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname))); if (p !== root && !p.startsWith(root + sep)) { res.writeHead(403).end(); return }
    const f = extname(p) ? p : join(root, 'index.html'), body = await readFile(f)
    res.writeHead(200, { 'content-type': TYPE[extname(f)] ?? 'application/octet-stream', 'cache-control': f.includes('assets') ? 'max-age=31536000' : 'no-cache' }).end(body)
  } catch { res.writeHead(404).end('Topilmadi') }
})
attachOnline(server)
server.listen(port, () => { console.log(`O‘yin ustaxonasi: http://localhost:${port}`); for (const a of lanAddresses()) console.log(`Shu Wi-Fi dagi telefonlar uchun: http://${a}:${port}`) })
