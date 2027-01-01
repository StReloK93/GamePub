// Tanlov oynasidagi kichik rasmlarni chizadi. Dastur 5199-portda ishlab turgan bo‘lsin (npx vite --port 5199).
// node tools/modellar/rasm.mjs [id…]    (playwright kerak)
import { createRequire } from 'module'
import { mkdirSync, writeFileSync } from 'fs'
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright'), only = process.argv.slice(2), out = new URL('../../src/assets/modellar/', import.meta.url)
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1200, height: 800 } })
p.on('pageerror', e => console.log('XATO', e.message)); await p.goto('http://localhost:5199/#personajlar'); await p.waitForTimeout(2500)
const pics = await p.evaluate(async only => {
  const M = await import('/src/domain/models.ts'), T = await import(performance.getEntriesByType('resource').map(e => e.name).filter(n => n.includes('engine/thumbs.ts')).at(-1) ?? '/src/engine/thumbs.ts'), { starterCharacters } = await import('/src/domain/characters.ts'), { starterAssets } = await import('/src/domain/assets.ts')
  const C = starterCharacters()[0], A = starterAssets(), jobs = {}
  for (const m of M.CHAR_MODELS) jobs[m.id] = () => T.characterThumb({ ...C, model: m.id, weapon: 'none', offhand: 'none', body: { height: 1, width: 1, head: 1 } })
  for (const [kind, l] of Object.entries(M.ASSET_MODELS)) for (const m of l) jobs[m.id] = () => T.assetThumb({ ...A.find(a => a.kind === kind), model: m.id, shape: { a: .5, b: .5, c: .5 } })
  const res = {}, small = async u => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 112; const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, 112, 112); return c.toDataURL('image/webp', .82).split(',')[1] }
  for (let k = 0; k < 400; k++) { let left = 0; for (const [id, f] of Object.entries(jobs)) if (!res[id] && (!only.length || only.includes(id))) { const u = f(); if (u.startsWith('data:image/webp')) res[id] = await small(u); else left++ } if (!left) break; await new Promise(r => setTimeout(r, 200)) }
  return res
}, only)
for (const [id, d] of Object.entries(pics)) writeFileSync(new URL(id + '.webp', out), Buffer.from(d, 'base64'))
console.log(Object.keys(pics).length, 'rasm'); await b.close()
