import { ref } from 'vue'
import { useStudio } from './stores/studio'
/** To‘liq ekran: butun sahifa olinadi, shunda oynalar ham ustida qoladi. Esc o‘yinda kerak (pauza, do‘konni yopish), shuning uchun Chrome’da u qulflanadi, chiqish uchun bosib turiladi. */
type Old = HTMLElement & { webkitRequestFullscreen?: () => void }
type OldDoc = Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => void }
type Lock = Navigator & { keyboard?: { lock(k: string[]): Promise<void>; unlock(): void } }
const d = document as OldDoc, at = () => !!(d.fullscreenElement ?? d.webkitFullscreenElement)
export const full = ref(at())
for (const e of ['fullscreenchange', 'webkitfullscreenchange']) d.addEventListener(e, () => { full.value = at(); if (!full.value) (navigator as Lock).keyboard?.unlock() })
export async function toggleFull() {
  const el = d.documentElement as Old
  try {
    if (at()) { await (d.exitFullscreen ? d.exitFullscreen() : d.webkitExitFullscreen?.()); return }
    if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen(); else throw 0
    void (navigator as Lock).keyboard?.lock(['Escape']).catch(() => {})
  } catch { useStudio().say('Bu oynada to‘liq ekran ochilmaydi. Havolani Chrome’da oching') }
}
