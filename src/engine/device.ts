/** Kompyuterda telefon ko‘rinishini sinash: sahifa ?tel bilan ochilsa, qurilma o‘zini sensorli telefon deb biladi va sichqoncha barmoq bo‘lib ishlaydi. */
export const TEL = new URLSearchParams(location.search).has('tel')
/** Shu kompyuterda sinov oynasini ochish mumkinmi: havoladagi yagona faylda ichki oyna ishlamaydi. */
export const canTel = () => !TEL && import.meta.env.MODE !== 'artifact' && matchMedia('(any-pointer: fine)').matches && innerWidth >= 1024
/** Dastur oynasi (tools/oyna.mjs) butun ekranni egallaydi: brauzer ochiq turgan bo‘lsa, --start-maximized ishlamaydi. */
if (new URLSearchParams(location.search).has('oyna')) try { moveTo(0, 0); resizeTo(screen.availWidth, screen.availHeight) } catch { /* oddiy oynada ruxsat yo‘q */ }
if (TEL) {
  const real = matchMedia.bind(window), FORCE: Record<string, boolean> = { '(pointer: coarse)': true, '(pointer: fine)': false, '(any-pointer: fine)': false, '(hover: hover)': false }
  window.matchMedia = q => { const m = real(q); return q in FORCE ? new Proxy(m, { get: (t, k) => { if (k === 'matches') return FORCE[q]; const v = Reflect.get(t, k); return typeof v === 'function' ? v.bind(t) : v } }) : m }
  let on = false
  const turn = (e: PointerEvent) => {
    if (!e.isTrusted || e.pointerType !== 'mouse') return; e.stopImmediatePropagation(); if (e.type === 'pointerdown') on = true; else if (!on) return; if (e.type === 'pointerup' || e.type === 'pointercancel') on = false
    e.target?.dispatchEvent(new PointerEvent(e.type, { bubbles: true, cancelable: true, composed: true, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: 'touch', isPrimary: true, button: e.type === 'pointermove' ? -1 : 0, buttons: on ? 1 : 0 }))
  }
  for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'] as const) addEventListener(t, turn, true)
  addEventListener('contextmenu', e => e.preventDefault(), true)
}
