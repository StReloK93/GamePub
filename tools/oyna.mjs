/** Kompyuterda o‘yinni alohida oynada ochadi: dastur serverini yoqadi, keyin Chrome yoki Edge ni manzil qatorisiz, dastur oynasi qilib ishga tushiradi. */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'

const E = process.env, dirs = [E.ProgramFiles, E['ProgramFiles(x86)'], E.LOCALAPPDATA].filter(Boolean)
const found = [E.OYIN_BRAUZER, ...['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].flatMap(f => dirs.map(d => join(d, f)))].find(f => f && existsSync(f))
// Kartalar brauzerda manzil bo‘yicha saqlanadi, shuning uchun manzil doim bitta: 5173. Band bo‘lsa, boshqa portga o‘tib ketmaydi.
const home = 'http://localhost:5173/', old = await fetch(home, { signal: AbortSignal.timeout(2500) }).then(r => r.text()).catch(e => e.name === 'TimeoutError' ? 'band' : '')
if (old && !old.includes('/src/main.ts')) { console.log('\n  5173-port band: boshqa dastur ishlab turibdi. Uni yoping va qaytadan oching.\n'); process.exit(1) }
const server = old ? null : await createServer({ server: { host: true, port: 5173, strictPort: true } }); if (server) { await server.listen(); server.printUrls() }
const url = home + '?oyna', plain = () => spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore' }).on('error', () => console.log('  Brauzerda oching: ' + home))
if (found) spawn(found, [`--app=${url}`, '--start-maximized'], { detached: true, stdio: 'ignore' }).on('error', plain).unref()
else plain()
console.log(old ? '\n  Oyin allaqachon ishlab turgan ekan, yangi oynasi ochildi.\n' : '\n  Oyin alohida oynada ochildi. Shu qora oynani yopsangiz, oyin ham toxtaydi.\n')
