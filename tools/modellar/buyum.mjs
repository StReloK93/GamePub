// Jihoz (buyum) belgilarini GLB modeldan chizadi: node tools/modellar/buyum.mjs GLB_PAPKA id=slug[,burilish,qiyalik[,CSS filtri]] …
// Dastur 5199-portda ishlab turgan bo‘lsin (npx vite --port 5199), playwright kerak.
import { createRequire } from 'module'
import { mkdirSync, readFileSync, writeFileSync } from 'fs'
const { chromium } = createRequire(process.env.PLAYWRIGHT ?? import.meta.url)('playwright'), [dir, ...jobs] = process.argv.slice(2), out = new URL('../../src/assets/jihozlar/', import.meta.url)
mkdirSync(out, { recursive: true })
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage()
p.on('pageerror', e => console.log('XATO', e.message)); await p.goto('http://localhost:5199/')
for (const j of jobs) {
  const [id, q] = j.split('='), [slug, yaw = '0', roll = '0', hue = '0'] = q.split(','), glb = readFileSync(`${dir}/${slug}.glb`).toString('base64')
  const d = await p.evaluate(async ([glb, yaw, roll, hue]) => {
    const T = await import('/tools/modellar/three.ts'), { GLTFLoader, RoomEnvironment } = T
    globalThis.R ??= (() => { const r = new T.WebGLRenderer({ antialias: true, alpha: true }); r.setSize(384, 384); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .85; return { r, env: new T.PMREMGenerator(r).fromScene(new RoomEnvironment(), .03).texture } })()
    const { r, env } = globalThis.R, s = new T.Scene(), g = new T.Group(); s.environment = env; s.environmentIntensity = 1
    const k = new T.DirectionalLight('#fff1d8', 4); k.position.set(-2, 3, 4); const w = new T.DirectionalLight('#a9d4ff', 3); w.position.set(3, 1, -3); s.add(k, w)
    const m = (await new GLTFLoader().parseAsync(Uint8Array.from(atob(glb), c => c.charCodeAt(0)).buffer, '')).scene, c = new T.Box3().setFromObject(m).getCenter(new T.Vector3()); m.position.sub(c); const y = new T.Group(); y.add(m); y.rotation.y = yaw * Math.PI / 180; g.add(y); g.rotation.set(.32, 0, roll * Math.PI / 180); s.add(g); g.updateMatrixWorld(true)
    let S = 0; const v = new T.Vector3(); m.traverse(o => { const a = o.geometry?.attributes.position; if (a) for (let i = 0; i < a.count; i += 3) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); S = Math.max(S, Math.abs(v.x), Math.abs(v.y)) } }); S *= 1.06
    const cam = new T.OrthographicCamera(-S, S, S, -S, -20, 20); r.render(s, cam)
    const o = document.createElement('canvas'); o.width = o.height = 112; const x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; if (hue !== "0") x.filter = hue; x.drawImage(r.domElement, 0, 0, 112, 112); return o.toDataURL('image/webp', .84).split(',')[1]
  }, [glb, +yaw, +roll, hue])
  writeFileSync(new URL(id + '.webp', out), Buffer.from(d, 'base64'))
}
console.log(jobs.length, 'belgi'); await b.close()
