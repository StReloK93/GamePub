/** Kompyuterda o‘yinni haqiqiy to‘liq ekranda ochadi: dastur serverini yoqadi, keyin Chrome yoki Edge ni o‘ziga alohida, chekkasiz oynada ishga tushiradi. Sichqonchani shu ekranda tools/ushla.ps1 ushlab turadi. */
import { spawn } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { existsSync, mkdirSync } from 'node:fs'
import { createServer as http } from 'node:http'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createServer } from 'vite'
import { FAYL, JOY } from './saqla.mjs'

const E = process.env, dirs = [E.ProgramFiles, E['ProgramFiles(x86)'], E.LOCALAPPDATA].filter(Boolean), wait = ms => new Promise(r => setTimeout(r, ms))
const found = [E.OYIN_BRAUZER, ...['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].flatMap(f => dirs.map(d => join(d, f)))].find(f => f && existsSync(f))
// Kartalar brauzerda manzil bo‘yicha saqlanadi, shuning uchun manzil doim bitta: 5173. Band bo‘lsa, boshqa portga o‘tib ketmaydi.
const home = 'http://localhost:5173/', old = await fetch(home, { signal: AbortSignal.timeout(2500) }).then(r => r.text()).catch(e => e.name === 'TimeoutError' ? 'band' : '')
if (old && !old.includes('/src/main.ts')) { console.log('\n  5173-port band: boshqa dastur ishlab turibdi. Uni yoping va qaytadan oching.\n'); process.exit(1) }
const server = old ? null : await createServer({ server: { host: true, port: 5173, strictPort: true } }); if (server) { await server.listen(); server.printUrls() }
if (!found) { spawn('cmd', ['/c', 'start', '', home], { stdio: 'ignore' }).on('error', () => console.log('  Brauzerda oching: ' + home)); console.log('\n  Chrome yoki Edge topilmadi, oyin oddiy brauzerda ochildi.\n') }
else {
  // Birinchi marta: oldingi oynada (oddiy brauzerda) qilingan kartalar yangi oynaga olib o‘tiladi, o‘sha oyna o‘zi yopiladi
  if (!existsSync(FAYL)) { console.log('\n  Oldingi kartalaringiz kochirilmoqda...'); spawn(found, [`--app=${home}?topshir`, '--window-size=420,200'], { detached: true, stdio: 'ignore' }).on('error', () => {}).unref(); for (let i = 0; i < 50 && !existsSync(FAYL); i++) await wait(300) }
  const held = await holder(), edge = /msedge/i.test(found), full = !E.OYIN_OYNA
  mkdirSync(JOY, { recursive: true })
  // Yopish belgisi shu yerga xabar beradi: server boshqa oynada (masalan VS Code da) yoqilgan bo‘lsa ham ishlaydi
  const key = '/' + randomUUID(), bell = http((q, r) => { r.statusCode = q.url === key && q.method === 'POST' ? 204 : 404; r.end(); if (r.statusCode === 204) win.kill() }); await new Promise(ok => bell.listen(0, '127.0.0.1', ok))
  const at = Date.now(), win = spawn(found, [`--user-data-dir=${join(JOY, edge ? 'edge' : 'chrome')}`, ...(full ? ['--kiosk', ...(edge ? ['--edge-kiosk-type=fullscreen'] : [])] : ['--start-maximized']), `--app=${home}?oyna${held ? '&tut' : ''}&yop=${bell.address().port}${key}`, '--no-first-run', '--no-default-browser-check', '--hide-crash-restore-bubble', '--disable-features=Translate', '--disable-pinch', '--overscroll-history-navigation=0', '--autoplay-policy=no-user-gesture-required', '--force_high_performance_gpu'], { stdio: 'ignore' })
  win.on('error', () => console.log('  Oyna ochilmadi. Brauzerda oching: ' + home))
  // Oyna yopilsa, hammasi tugaydi. Oyna oldindan ochiq bo‘lsa, brauzer darrov chiqib ketadi: unda server ishlab turaveradi.
  win.on('exit', () => { if (Date.now() - at > 6000) { held?.kill(); process.exit(0) } })
  console.log(`\n  Oyin toliq ekranda ochildi${held ? '' : ' (sichqonchani brauzer ushlaydi)'}. Chiqish: bosh sahifada yuqoridagi ochirish belgisi yoki Alt+F4.\n  Shu qora oynani yopsangiz, oyin ham toxtaydi.\n`)
}
/** Windows yordamchisi tayyor bo‘lsa qaytaradi, aks holda null: unda sichqonchani sahifaning o‘zi ushlaydi. */
function holder() {
  if (process.platform !== 'win32') return null
  return new Promise(ok => {
    const p = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', join(dirname(fileURLToPath(import.meta.url)), 'ushla.ps1'), '-Ota', String(process.pid)], { stdio: ['ignore', 'pipe', 'ignore'], windowsHide: true }), t = setTimeout(() => { p.kill(); ok(null) }, 15000), done = v => { clearTimeout(t); ok(v) }
    p.on('error', () => done(null)); p.on('exit', () => done(null)); p.stdout.on('data', b => { if (String(b).includes('tayyor')) done(p) })
  })
}
