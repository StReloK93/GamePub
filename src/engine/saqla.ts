/** Shu kompyuterdagi umumiy saqlov (tools/saqla.mjs): oyin oynasi va oddiy brauzer bir xil kartalarni ko‘radi. Sahifa ochilganda yangirog‘i olinadi. Havolada va telefonda ishlamaydi. */
const Q = new URLSearchParams(location.search), DATA = 'oyin-ustaxonasi', TIL = 'oyin-ustaxonasi-til', AT = 'oyin-ustaxonasi-vaqt'
/** OYNA – tools/oyna.mjs ochgan to‘liq ekran; TUT – sichqonchani Windows yordamchisi ushlab turibdi. */
export const OYNA = Q.has('oyna'), TUT = Q.has('tut'), HAND = Q.has('topshir')
const on = import.meta.env.DEV && import.meta.env.MODE !== 'test' && /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !Q.has('tel')
const post = (url: string, body: string, last = false) => void fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: last && body.length < 6e4 }).catch(() => {})
const pack = (at: number) => JSON.stringify({ at, data: localStorage.getItem(DATA), til: localStorage.getItem(TIL) })
let had = ''
/** Saqlangandan keyin faylga ham yozadi, o‘zgarish bo‘lmasa jim turadi. */
export function share(last = false) { if (!on) return; try { const d = (localStorage.getItem(DATA) ?? '') + localStorage.getItem(TIL); if (d === had) return; had = d; const at = Date.now(); localStorage.setItem(AT, String(at)); post('/saqla', pack(at), last) } catch { /* xotira yopiq */ } }
export const quit = () => { const y = Q.get('yop'); if (y && /^\d+\/[\w-]+$/.test(y)) void fetch(`http://127.0.0.1:${y}`, { method: 'POST', mode: 'no-cors', keepalive: true }).catch(() => {}); else close() }
if (on) try {
  const x = new XMLHttpRequest(); x.open('GET', '/saqla', false); x.send(); const f = x.status === 200 ? JSON.parse(x.responseText) as { at: number; data: string | null; til: string | null } | null : null, mine = Number(localStorage.getItem(AT) ?? 0)
  if (f && f.at > mine) { if (f.data) localStorage.setItem(DATA, f.data); if (f.til) localStorage.setItem(TIL, f.til); if (f.data) localStorage.setItem(AT, String(f.at)) }
  had = (localStorage.getItem(DATA) ?? '') + localStorage.getItem(TIL)
  if (HAND) { if (!f) { const y = new XMLHttpRequest(); y.open('POST', '/saqla', false); y.setRequestHeader('Content-Type', 'application/json'); y.send(pack(localStorage.getItem(DATA) ? Date.now() : 1)) } close() }
  else if (!f && localStorage.getItem(DATA)) { had = ''; share() }
} catch { /* server yo‘q */ }
