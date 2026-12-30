import { clamp } from '../domain/util'
import { stage } from './stage'

interface Opts { size: () => [number, number]; paint?: () => boolean; onDown?: (x: number, y: number) => void; onPaint?: (x: number, y: number) => void; onUp?: () => void; onTap?: (x: number, y: number, mouse: boolean) => void; onRelease?: () => void; onHover?: (x: number, y: number) => void; /** Berilsa, bir barmoq xaritani surmaydi, joystik bo‘ladi */ onStick?: (dx: number, dy: number) => void; /** Sichqoncha bosib turilganda: qahramon shu joyga yuradi */ onHold?: (x: number, y: number, first: boolean) => void }
/** Xarita kamerasi: bir barmoq yoki chap tugma ish, ikki barmoq yoki o‘ng tugma siljitish va yaqinlashtirish. */
export function mapCamera(o: Opts) {
  const c = stage.canvas, P = new Map<number, { x: number; y: number }>(); let moved = 0, painting = false, hold = false, pinch = 0, mid = { x: 0, y: 0 }, late: { x: number; y: number } | null = null, from = { x: 0, y: 0 }
  const xy = (e: { clientX: number; clientY: number }) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top } }
  const zoom = (k: number) => { stage.size = clamp(stage.size * k, 4, 34) }
  const two = () => { const [a, b] = [...P.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }
  const begin = (p: { x: number; y: number }) => { painting = true; late = null; o.onDown?.(p.x, p.y); o.onPaint?.(p.x, p.y) }
  const down = (e: PointerEvent) => {
    c.setPointerCapture(e.pointerId); const p = xy(e); P.set(e.pointerId, p); moved = P.size > 1 ? 99 : 0; if (P.size === 1) from = p
    if (P.size === 2) { late = null; o.onStick?.(0, 0); if (painting) { painting = false; o.onUp?.() } const t = two(); pinch = t.d; mid = t; return }
    if (o.onHold && e.pointerType === 'mouse' && e.button !== 1) { hold = true; return o.onHold(p.x, p.y, true) }
    if (P.size === 1 && e.button === 0 && o.paint?.()) { if (e.pointerType === 'touch') late = p; else begin(p) }
  }
  const move = (e: PointerEvent) => {
    const p = xy(e), q = P.get(e.pointerId); if (!q) return o.onHover?.(p.x, p.y)
    const dx = p.x - q.x, dy = p.y - q.y; P.set(e.pointerId, p); moved += Math.abs(dx) + Math.abs(dy)
    if (hold) { if (moved > 5) o.onHold!(p.x, p.y, false); return }
    if (P.size === 2) { const t = two(); zoom(pinch / Math.max(20, t.d)); pinch = t.d; stage.pan(t.x - mid.x, t.y - mid.y, ...o.size()); mid = t; return }
    // Barmoqda chizish biroz kechikib boshlanadi: ikkinchi barmoq tegsa siljitish bo‘lsin
    if (late && moved > 5) begin(late)
    if (painting) { o.onPaint?.(p.x, p.y); o.onHover?.(p.x, p.y) } else if (!late && P.size === 1 && moved > 5) o.onStick ? o.onStick(p.x - from.x, p.y - from.y) : stage.pan(dx, dy, ...o.size())
  }
  const up = (e: PointerEvent) => {
    const p = P.get(e.pointerId); if (!p) return; P.delete(e.pointerId)
    if (late && e.type === 'pointerup') begin(late)
    late = null; o.onStick?.(0, 0)
    if (hold) { hold = false; o.onRelease?.(); if (moved > 5) return }
    if (painting) { painting = false; o.onUp?.() } else if (moved < 8 && e.button === 0 && e.type === 'pointerup') o.onTap?.(p.x, p.y, e.pointerType === 'mouse')
    if (P.size) moved = 99
  }
  const wheel = (e: WheelEvent) => { e.preventDefault(); zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0016)) }, menu = (e: Event) => e.preventDefault()
  c.addEventListener('pointerdown', down); c.addEventListener('pointermove', move); c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up); c.addEventListener('wheel', wheel, { passive: false }); c.addEventListener('contextmenu', menu)
  return { zoom, dispose() { c.removeEventListener('pointerdown', down); c.removeEventListener('pointermove', move); c.removeEventListener('pointerup', up); c.removeEventListener('pointercancel', up); c.removeEventListener('wheel', wheel); c.removeEventListener('contextmenu', menu) } }
}
/** Butun xaritani ekranga sig‘diradi. tight: tor telefonda biroz yaqinroq. */
export function fitMap(w: number, h: number, tight = false, pad = { bottom: 0, left: 0 }) {
  stage.yaw = Math.PI / 4; stage.pitch = .66
  const W = (w + h) * Math.SQRT1_2, H = W * Math.sin(stage.pitch) + 1.6, vw = Math.max(120, stage.w - pad.left), vh = Math.max(120, stage.h - pad.bottom), a = vw / vh, full = Math.max(H * 1.1, W / a * 1.06)
  const size = clamp(tight && a < .9 ? full * .62 : full, 3, 34) * stage.h / vh, k = size / stage.h, up = pad.bottom / 2 * k / Math.sin(stage.pitch), side = -pad.left / 2 * k, s = Math.sin(stage.yaw), c = Math.cos(stage.yaw)
  stage.view(w / 2 + up * s + side * c, .2, h / 2 + up * c - side * s, size)
}
