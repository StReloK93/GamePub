import { clamp } from '../domain/util'
import { stage } from './stage'

interface Opts { /** Yaqinlashtirish chegarasi */ range?: () => [number, number]; size: () => [number, number]; paint?: () => boolean; onDown?: (x: number, y: number) => void; onPaint?: (x: number, y: number) => void; onUp?: () => void; onTap?: (x: number, y: number, mouse: boolean) => void; onRelease?: () => void; onHover?: (x: number, y: number) => void; /** Berilsa, bir barmoq xaritani surmaydi, joystik bo‘ladi */ onStick?: (dx: number, dy: number, at: { x: number; y: number }) => void; /** W A S D va strelkalar xaritani suradi */ keys?: boolean; /** Sichqoncha bosib turilganda: qahramon shu joyga yuradi */ onHold?: (x: number, y: number, first: boolean, left: boolean) => void; /** Bir barmoq bosib turilganda ikkinchisi bilan tegilsa: faqat tanlash */ onPick?: (x: number, y: number) => void; /** Shu joydan boshlangan bir barmoqli surish joystik emas, kamerani suradimi */ look?: (x: number, y: number) => boolean; /** Kamera qo‘lda surildi */ onLook?: () => void }
/** Xarita kamerasi: bir barmoq yoki chap tugma ish, ikki barmoq yoki o‘ng tugma siljitish va yaqinlashtirish. */
export function mapCamera(o: Opts) {
  const c = stage.canvas, P = new Map<number, { x: number; y: number }>(); let moved = 0, painting = false, hold = false, pinch = 0, mid = { x: 0, y: 0 }, late: { x: number; y: number } | null = null, from = { x: 0, y: 0 }, peek: { id: number; x: number; y: number; t: number } | null = null
  let looking = false, side: { id: number; x: number; y: number; d: number } | null = null; const slide = (dx: number, dy: number) => { stage.pan(dx, dy, ...o.size()); o.onLook?.() }
  const xy = (e: { clientX: number; clientY: number }) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const zoom = (k: number) => { const [a, b] = o.range?.() ?? [4, 62]; stage.size = clamp(stage.size * k, a, b) }
  const two = () => { const [a, b] = [...P.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
  /** Joystik barmoq tekkan joyda paydo bo‘ladi, uzoqroq sursa o‘zi ergashadi. */
  const stick = (p: { x: number; y: number }) => { const dx = p.x - from.x, dy = p.y - from.y, l = Math.hypot(dx, dy), R = 52; if (l > R) from = { x: p.x - dx / l * R, y: p.y - dy / l * R }; o.onStick!(p.x - from.x, p.y - from.y, from) }
  // Sichqoncha o‘yin ichida ushlab turilganda brauzer buni rad etadi: unda hodisalarni MouseLock o‘zi yetkazadi
  const hug = (id: number) => { try { c.setPointerCapture(id) } catch { /* kerak emas */ } }
  const begin = (p: { x: number; y: number }) => { painting = true; late = null; o.onDown?.(p.x, p.y); o.onPaint?.(p.x, p.y) }
  const down = (e: PointerEvent) => {
    // Bosh barmoq joystikda turganda ikkinchi barmoq uni buzmaydi
    const pan = o.onStick && P.size === 1 && moved > 8 && e.pointerType === 'touch'
    if (o.onPick && P.size === 1 && e.pointerType === 'touch') { peek = { id: e.pointerId, ...xy(e), t: e.timeStamp }; }
    if (pan) { side = { id: e.pointerId, ...xy(e), d: 0 }; hug(e.pointerId); return }
    hug(e.pointerId); const p = xy(e); P.set(e.pointerId, p); moved = P.size > 1 ? 99 : 0; if (P.size === 1) { from = p; looking = e.button === 1 || e.pointerType === 'touch' && !!o.look?.(p.x, p.y) }
    if (P.size === 2) { late = null; o.onStick?.(0, 0, from); if (painting) { painting = false; o.onUp?.() } const t = two(); pinch = t.d; mid = t; return }
    if (o.onHold && e.pointerType === 'mouse' && e.button !== 1) { hold = true; return o.onHold(p.x, p.y, true, e.button === 0) }
    if (P.size === 1 && e.button === 0 && o.paint?.()) { if (e.pointerType === 'touch') late = p; else begin(p) }
  }
  const move = (e: PointerEvent) => {
    const p = xy(e), q = P.get(e.pointerId)
    // Chap barmoq yurgizib turganda o‘ng barmoq atrofni ko‘rsatadi
    if (side?.id === e.pointerId) { const dx = p.x - side.x, dy = p.y - side.y; side.d += Math.hypot(dx, dy); side.x = p.x; side.y = p.y; if (side.d > 14) slide(dx, dy); return }
    if (!q) return o.onHover?.(p.x, p.y)
    const dx = p.x - q.x, dy = p.y - q.y; P.set(e.pointerId, p); moved += Math.abs(dx) + Math.abs(dy)
    if (hold) { if (moved > 5) o.onHold!(p.x, p.y, false, false); return }
    if (P.size === 2 && peek && e.timeStamp - peek.t < 450 && Math.abs(two().d - pinch) < 14 && Math.hypot(two().x - mid.x, two().y - mid.y) < 10) return
    if (P.size === 2) { const t = two(); zoom(pinch / Math.max(20, t.d)); pinch = t.d; slide(t.x - mid.x, t.y - mid.y); mid = t; return }
    // Barmoqda chizish biroz kechikib boshlanadi: ikkinchi barmoq tegsa siljitish bo‘lsin
    if (late && moved > 5) begin(late)
    if (painting) { o.onPaint?.(p.x, p.y); o.onHover?.(p.x, p.y) } else if (!late && P.size === 1 && moved > 5) o.onStick && !looking ? stick(p) : slide(dx, dy)
  }
  const up = (e: PointerEvent) => {
    const k = peek; if (k?.id === e.pointerId) { peek = null; const q = xy(e); if (e.type === 'pointerup' && e.timeStamp - k.t < 600 && Math.hypot(q.x - k.x, q.y - k.y) < 14) o.onPick!(q.x, q.y) }
    if (side?.id === e.pointerId) { side = null; return }
    const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId)
    if (late && e.type === 'pointerup') begin(late)
    late = null; o.onStick?.(0, 0, from)
    if (hold) { hold = false; o.onRelease?.(); if (moved > 5) return }
    if (painting) { painting = false; o.onUp?.() } else if (moved < 8 && e.button === 0 && e.type === 'pointerup') o.onTap?.(p.x, p.y, e.pointerType === 'mouse')
    if (P.size) moved = 99
  }
  const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0016)) }, menu = (e: Event) => e.preventDefault()
  const held = new Set<string>(); let raf = 0, last = 0
  const glide = (t: number) => { const dt = Math.min(.05, (t - last) / 1000), v = stage.h * .9 * dt, d = (a: string, b: string) => +(held.has(a) || held.has(b)); last = t; stage.pan((d('KeyA', 'ArrowLeft') - d('KeyD', 'ArrowRight')) * v, (d('KeyW', 'ArrowUp') - d('KeyS', 'ArrowDown')) * v, ...o.size()); raf = held.size ? requestAnimationFrame(glide) : 0 }
  const kd = (e: KeyboardEvent) => { if (!o.keys || e.ctrlKey || e.metaKey || !/^(Key[WASD]|Arrow)/.test(e.code) || (e.target as HTMLElement).matches('input, select, [role=dialog] *')) return; e.preventDefault(); held.add(e.code); if (!raf) { last = performance.now(); raf = requestAnimationFrame(glide) } }
  const ku = (e: KeyboardEvent) => held.delete(e.code), blur = () => held.clear()
  addEventListener('keydown', kd); addEventListener('keyup', ku); addEventListener('blur', blur)
  c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('wheel', wheel, { passive: false }); c.addEventListener('contextmenu', menu)
  return { zoom, dispose() { cancelAnimationFrame(raf); removeEventListener('keydown', kd); removeEventListener('keyup', ku); removeEventListener('blur', blur); c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); c.removeEventListener('wheel', wheel); c.removeEventListener('contextmenu', menu) } }
}
/** Kamera burchagi. flat: to‘g‘ri tomondan va tikroq, yo‘llar ekranda ham 90° burilib ko‘rinadi. */
export const VIEW = (flat?: boolean) => flat ? { yaw: 0, pitch: .92 } : { yaw: Math.PI / 4, pitch: .66 }
/** Butun xaritani ekranga sig‘diradi. tight: tor telefonda biroz yaqinroq. */
export function fitMap(w: number, h: number, tight = false, pad = { bottom: 0, left: 0 }, flat?: boolean) {
  Object.assign(stage, VIEW(flat))
  const W = flat ? w : (w + h) * Math.SQRT1_2, H = (flat ? h : W) * Math.sin(stage.pitch) + 1.6, vw = Math.max(120, stage.w - pad.left), vh = Math.max(120, stage.h - pad.bottom), a = vw / vh, full = Math.max(H * 1.1, W / a * 1.06)
  const size = clamp(tight ? full * (a < .9 ? .58 : .8) : full, 3, 62) * stage.h / vh, k = size / stage.h, up = pad.bottom / 2 * k / Math.sin(stage.pitch), side = -pad.left / 2 * k, s = Math.sin(stage.yaw), c = Math.cos(stage.yaw)
  stage.view(w / 2 + up * s + side * c, .2, h / 2 + up * c - side * s, size)
}
