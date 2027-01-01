/** Qahramonlar yuzini oldindan chizib, src/assets/yuzlar ga yozadi. Model, rang yoki FACE o‘zgarsa qayta ishga tushiriladi: node tools/yuzlar.mjs <manzil> (playwright kerak). */
import { writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
const b = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1000, height: 700 } })
await p.goto((process.argv[2] || 'http://localhost:5173') + '/?chiz'); await p.waitForTimeout(1500)
const U = await p.evaluate(async () => {
  const T = await import(performance.getEntriesByType('resource').map(e => e.name).filter(n => n.includes('engine/thumbs.ts')).at(-1)), { starterCharacters } = await import('/src/domain/characters.ts'), { KITS } = await import('/src/domain/kits.ts'), C = starterCharacters().filter(c => KITS[c.id] && c.model), U = {}
  for (let k = 0; k < 400 && Object.keys(U).length < C.length; k++) { for (const c of C) if (!U[c.id]) { const u = T.characterThumb(c, 'face'); if (u.startsWith('data:image/webp')) U[c.id] = u } await new Promise(r => setTimeout(r, 150)) }
  return U
})
for (const [k, v] of Object.entries(U)) writeFileSync(new URL(`../src/assets/yuzlar/${k}.webp`, import.meta.url), Buffer.from(v.split(',')[1], 'base64'))
console.log(Object.keys(U).length, 'ta yuz yozildi'); await b.close()
