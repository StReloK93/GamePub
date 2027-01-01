/** Kompyuterda o‘yinni alohida oynada ochadi: dastur serverini yoqadi, keyin Chrome yoki Edge ni manzil qatorisiz, dastur oynasi qilib ishga tushiradi. */
import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { createServer } from 'vite'

const E = process.env, dirs = [E.ProgramFiles, E['ProgramFiles(x86)'], E.LOCALAPPDATA].filter(Boolean)
const found = [E.OYIN_BRAUZER, ...['Google/Chrome/Application/chrome.exe', 'Microsoft/Edge/Application/msedge.exe'].flatMap(f => dirs.map(d => join(d, f)))].find(f => f && existsSync(f))
const server = await createServer({ server: { host: true } }); await server.listen(); server.printUrls()
const url = server.resolvedUrls?.local[0] ?? `http://localhost:${server.config.server.port}/`
if (found) spawn(found, [`--app=${url}`, '--start-maximized'], { detached: true, stdio: 'ignore' }).on('error', () => server.openBrowser()).unref()
else server.openBrowser()
console.log('\n  Oyin alohida oynada ochildi. Shu qora oynani yopsangiz, oyin ham toxtaydi.\n')
