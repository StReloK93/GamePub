<script setup lang="ts">
/** Kichik xarita: kamera bilan bir xil burilgan. Bosilgan joyga qahramon yuradi yoki kamera boradi. */
import { onMounted, ref } from 'vue'
import { GROUNDS, WATER } from '../domain/map'
import { RUNES } from '../domain/kit'
import type { Sim } from '../domain/sim'
import type { CharacterDef } from '../domain/types'
import { characterThumb } from '../engine/thumbs'
const p = defineProps<{ sim: Sim; me: number; w?: number; /** Kamera ramkasi doim chizilsin */ view?: boolean }>(), emit = defineEmits<{ go: [x: number, z: number, left: boolean] }>()
const cv = ref<HTMLCanvasElement>(), m = p.sim.map, W = p.w ?? (innerWidth > 1023 ? 176 : m.flat ? 104 : 112), Q = 2, F = !!m.flat, K = W / (F ? m.w : m.w + m.h), Y = F ? 1 : .62, H = Math.ceil((F ? m.h : m.w + m.h) * K * Y)
const at = (x: number, z: number): [number, number] => F ? [x * K, z * K] : [(x - z + m.h) * K, (x + z) * K * Y]
let base: HTMLCanvasElement | null = null
function ground() {
  const c = document.createElement('canvas'); c.width = W * Q; c.height = H * Q; const x = c.getContext('2d')!; x.scale(Q, Q)
  for (let i = 0; i < m.w * m.h; i++) { const [a, b] = at(i % m.w + .5, ((i / m.w) | 0) + .5), g = m.ground[i]; x.fillStyle = p.sim.lanes && m.sizes && !m.level[i] && g !== WATER ? '#3f8a9a' : GROUNDS.find(q => q.id === g)?.top ?? '#777'; const lit = () => { if (!m.items[i]) { x.globalAlpha = .2; x.fillStyle = '#fff'; x.fill() } }; x.globalAlpha = m.items[i] && g !== WATER ? .38 : 1; if (F) { const q = K * 1.06; x.fillRect(a - q / 2, b - q / 2, q, q); if (!m.items[i]) { x.globalAlpha = .2; x.fillStyle = '#fff'; x.fillRect(a - q / 2, b - q / 2, q, q) } continue } x.beginPath(); x.moveTo(a, b - K * Y * 1.12); x.lineTo(a + K * 1.12, b); x.lineTo(a, b + K * Y * 1.12); x.lineTo(a - K * 1.12, b); x.fill(); lit() }
  return c
}
/** Qahramonlar yuzi bilan chiqadi: kim qayerda ekani bir qarashda bilinadi. */
const faces = new Map<string, HTMLImageElement>()
function face(d: CharacterDef) { let i = faces.get(d.id); const src = i ? '' : characterThumb(d, 'face'); if (!i && src && !src.startsWith('data:image/gif')) { i = new Image(); i.src = src; faces.set(d.id, i) } return i?.complete && i.naturalWidth ? i : null }
/** Jamoa ko‘rmayotgan joy biroz xira: kichik rasm cho‘zilib chiziladi. */
let fog: HTMLCanvasElement | null = null
function veil(x: CanvasRenderingContext2D, side: 0 | 1) { if (!fog) { fog = document.createElement('canvas'); fog.width = m.w; fog.height = m.h } const f = fog.getContext('2d')!, d = f.createImageData(m.w, m.h), G = p.sim.lanes!.sight[side]; for (let i = 0; i < G.length; i++) { d.data[i * 4] = 10; d.data[i * 4 + 1] = 16; d.data[i * 4 + 2] = 22; d.data[i * 4 + 3] = G[i] ? 0 : 105 } f.putImageData(d, 0, 0); x.drawImage(fog, 0, 0, W, H) }
function paint(view: { x: number; z: number; s: number }) {
  const c = cv.value; if (!c) return; const x = c.getContext('2d')!, S = p.sim, side = S.players[p.me]?.side ?? 0; base ??= ground(); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, c.width, c.height); x.drawImage(base, 0, 0); x.scale(Q, Q)
  if (S.lanes) veil(x, side)
  const dot = (X: number, Z: number, r: number, f: string) => { const [a, b] = at(X, Z); x.fillStyle = 'rgba(8,12,9,.75)'; x.beginPath(); x.arc(a, b, r + .9, 0, 7); x.fill(); x.fillStyle = f; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill() }
  const hero = (u: Sim['units'][0], c: string, r: number) => { const f = face(u.def), [a, b] = at(u.x, u.z); dot(u.x, u.z, r, c); if (!f) return; x.save(); x.beginPath(); x.arc(a, b, r - 1.3, 0, 7); x.fillStyle = '#26302b'; x.fill(); x.clip(); const q = (r - 1.3) * 2; x.drawImage(f, a - q / 2, b - q / 2, q, q); x.restore() }
  for (const g of S.gems) if (!g.taken) dot(g.x, g.z, 1.3, '#e8c063'); for (const d of S.drops) if (d.kind === 'box') dot(d.x, d.z, 2.4, '#ffd75e'); else if (d.kind === 'rune' && d.rune && (!S.lanes || S.lanes.sight[side][S.cellAt(d.x, d.z)])) dot(d.x, d.z, 2.6, RUNES[d.rune].color)
  for (const l of S.lamps) dot(l.x, l.z, l.lit ? 2.6 : 2, l.lit ? '#ffb43c' : l.k ? '#d9a860' : '#8c8577')
  for (const t of S.towers) dot(t.cell % m.w + .5, ((t.cell / m.w) | 0) + .5, 1.7, '#8fc4e4'); if (S.baseMax && m.base >= 0) dot(m.base % m.w + .5, ((m.base / m.w) | 0) + .5, 3.2, '#8fc4e4')
  if (S.lanes) for (const u of S.lanes.forts) if (u.dead < 0) { const [a, b] = at(u.x, u.z), r = (u.fort!.tier === 5 ? 3.6 : u.fort!.rax !== undefined ? 1.5 : 2.1) * W / 130; x.fillStyle = 'rgba(8,12,9,.8)'; x.fillRect(a - r - .9, b - r - .9, r * 2 + 1.8, r * 2 + 1.8); x.fillStyle = u.team === side ? '#8fe070' : '#ff5a44'; x.fillRect(a - r, b - r, r * 2, r * 2) }
  for (const u of S.units) if (!u.fort && !(S.lanes && u.kit) && u.dead < 0 && u.player !== p.me && (S.shows(S.players[p.me]?.unit ?? null, side, u) || (u.caught && S.save))) dot(u.x, u.z, u.boss ? 3.6 : u.elite || u.kit ? 2.9 : S.lanes ? 1.1 : 1.7, u.team === 2 ? '#ffc23c' : u.team === side ? '#8fd070' : u.boss || u.elite ? '#ff9a3c' : '#ff5a44')
  if (S.lanes) { for (const w of S.lanes.wards) if (w.team === side) dot(w.x, w.z, 1.8, '#ffe48a'); const q = S.players[p.me], m = q?.mail[0], e = q?.unit; if (m && e) { const h = S.center(e.home), k = Math.max(0, Math.min(1, 1 - m.t / m.all)); dot(h.x + (e.x - h.x) * k, h.z + (e.z - h.z) * k, 2, '#c4dd84') } }
  const R0 = W > 150 ? 7 : 6; if (S.lanes) for (const u of S.units) if (u.kit && u.dead < 0 && u.player !== p.me && S.shows(S.players[p.me]?.unit ?? null, side, u)) hero(u, u.team === side ? '#4fa3ff' : '#ff4a34', R0)
  const u = S.players[p.me]?.unit; if (u && u.dead < 0) S.lanes ? hero(u, '#ffffff', R0 + 1) : dot(u.x, u.z, 2.9, '#ffffff'); if (!u || p.view) { const [a, b] = at(view.x, view.z), h = view.s * K * (F ? .63 : .72); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 1; const q = h * innerWidth / innerHeight, L = Math.max(1, a - q), T = Math.max(1, b - h), R = Math.min(W - 1, a + q), B = Math.min(H - 1, b + h); if (B - T < H - 6 || R - L < W * .5) { x.beginPath(); x.roundRect(L, T, R - L, B - T, 4); x.stroke() } }
}
function tap(e: PointerEvent) { const r = cv.value!.getBoundingClientRect(), fx = (e.clientX - r.left - 6) / (r.width - 12) * W / K, a = fx - m.h, b = (e.clientY - r.top - 6) / (r.height - 12) * H / K / Y, left = e.button <= 0; if (F) return emit('go', Math.max(0, Math.min(m.w, fx)), Math.max(0, Math.min(m.h, b)), left); emit('go', Math.max(0, Math.min(m.w, (a + b) / 2)), Math.max(0, Math.min(m.h, (b - a) / 2)), left) }
onMounted(() => paint({ x: 0, z: 0, s: 10 })); defineExpose({ paint })
</script>
<template><canvas ref="cv" :width="W * Q" :height="H * Q" :style="{ width: W + 'px', height: H + 'px' }" class="pointer-events-auto box-content cursor-pointer touch-none rounded-2xl bg-glass p-1.5" role="img" aria-label="Kichik xarita" @pointerdown.stop="tap" @pointermove.stop="e => view && e.buttons === 1 && tap(e)" @contextmenu.prevent /></template>
