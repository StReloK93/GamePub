import { ref, shallowRef } from 'vue'
/** Telefonga o‘rnatilgan ilova (GitHub Pages dagi nusxa): o‘rnatish tugmasi, yangilanish va internetsiz o‘ynash. */
interface Ask extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
export const ILOVA = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches && !document.fullscreenElement && !new URLSearchParams(location.search).has('oyna')
/** Brauzer o‘rnatishga ruxsat bergan paytda to‘ladi */
export const ask = shallowRef<Ask | null>(null)
/** Yangi nusxa yuklab bo‘lindi, qayta ochilsa o‘sha ishlaydi */
export const fresh = ref(false)
let next: ServiceWorker | null = null
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask.value = e as Ask }); addEventListener('appinstalled', () => { ask.value = null })
export async function install() { const a = ask.value; if (!a) return; ask.value = null; await a.prompt() }
export const renew = () => { next?.postMessage('almash') }
if (import.meta.env.MODE === 'pages' && 'serviceWorker' in navigator) addEventListener('load', async () => {
  const S = navigator.serviceWorker, had = !!S.controller; let gone = false
  S.addEventListener('controllerchange', () => { if (had && !gone) { gone = true; location.reload() } })
  const r = await S.register('./sw.js', { updateViaCache: 'none' }).catch(() => null); if (!r) return
  const ready = (w: ServiceWorker | null) => { if (w && S.controller) { next = w; fresh.value = true } }
  ready(r.waiting); r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state === 'installed') ready(w) }) })
  // Ilova kun bo‘yi yopilmasligi mumkin: qaytib kirilganda ham tekshiriladi
  let last = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 6e5) { last = Date.now(); void r.update().catch(() => {}) } })
  if (ILOVA) setTimeout(() => void S.ready.then(q => q.active?.postMessage({ hammasi: matchMedia('(pointer: coarse)').matches ? '-l' : '-h' })), 20000)
})
