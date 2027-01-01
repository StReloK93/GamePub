import type { GameMap, Ground } from './types'

export const GROUNDS: { id: Ground; name: string; top: string; side: string }[] = [
  { id: 0, name: 'Maysa', top: '#5c7a47', side: '#705a4a' }, { id: 1, name: 'Yo‘l', top: '#ad905a', side: '#66523e' }, { id: 2, name: 'Suv', top: '#407587', side: '#355868' },
  { id: 3, name: 'Qum', top: '#bb9960', side: '#89684f' }, { id: 4, name: 'Qor', top: '#9db6c1', side: '#6f8491' }, { id: 5, name: 'Tosh', top: '#75797e', side: '#575a5d' }, { id: 6, name: 'Baland o‘t', top: '#4a673d', side: '#66523e' },
]
export const PATH = 1, WATER = 2, GRASS = 6, MAX_LEVEL = 3, LEVEL_H = .38
export const heightOf = (m: GameMap, i: number) => m.ground[i] === WATER ? m.level[i] * LEVEL_H - .16 : m.level[i] * LEVEL_H
export const emptyMap = (w: number, h: number, g: Ground = 0): GameMap => ({ w, h, ground: Array(w * h).fill(g), level: Array(w * h).fill(0), items: Array(w * h).fill(null), start: -1, base: -1, spawn: -1 })
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const
export function neighbours(m: GameMap, i: number) {
  const x = i % m.w, z = (i / m.w) | 0, o: number[] = []
  for (const [a, b] of DIRS) { const X = x + a, Z = z + b; if (X >= 0 && Z >= 0 && X < m.w && Z < m.h) o.push(Z * m.w + X) }
  return o
}
/** Dushman chiqadigan hamma joylar: asosiysi va qo‘shimcha darvozalar. */
export const gatesOf = (m: GameMap) => [m.start, ...(m.gates ?? [])].filter(c => c >= 0)
const isGate = (m: GameMap, i: number) => i === m.start || !!m.gates?.includes(i)
export const walkable = (m: GameMap, i: number, blocked?: Uint8Array) => m.ground[i] !== WATER && !m.items[i] && !blocked?.[i]

/** Nishongacha masofalar maydoni. onlyPath: faqat yo‘l kataklari bo‘ylab. -1 = yetib bo‘lmaydi. */
export function field(m: GameMap, target: number | number[], onlyPath: boolean, blocked?: Uint8Array): Int16Array {
  const d = new Int16Array(m.w * m.h).fill(-1), q = (Array.isArray(target) ? target : [target]).filter(t => t >= 0)
  for (const t of q) d[t] = 0
  const { w, h } = m; for (let k = 0; k < q.length; k++) { const c = q[k], x = c % w, v = d[c] + 1, L = m.level[c]; for (let j = 0; j < 4; j++) {
    const n = j === 0 ? c + 1 : j === 1 ? c - 1 : j === 2 ? c + w : c - w; if (j === 0 ? x === w - 1 : j === 1 ? !x : j === 2 ? n >= w * h : n < 0) continue
    if (d[n] >= 0 || Math.abs(m.level[n] - L) > 1 || !(walkable(m, n, blocked) || isGate(m, n)) || (onlyPath && m.ground[n] !== PATH && !isGate(m, n))) continue
    d[n] = v; q.push(n)
  } }
  return d
}
/** c ga yurib borib bo‘ladigan eng yaqin n ta katak. Butun xaritani emas, faqat atrofni ko‘radi. */
export function nearest(m: GameMap, c: number, n: number) {
  const seen = new Set([c]), out: number[] = []; let ring = [c]
  while (ring.length && out.length < n) { ring.sort((a, b) => a - b); out.push(...ring); const next: number[] = []; for (const q of ring) for (const k of neighbours(m, q)) if (!seen.has(k) && Math.abs(m.level[q] - m.level[k]) <= 1 && (walkable(m, k) || isGate(m, k))) { seen.add(k); next.push(k) } ring = next }
  return out
}
/** Dushman yo‘li: chizilgan yo‘l bo‘lsa faqat undan, bo‘lmasa ochiq yerdan yuradi. */
export function route(m: GameMap, blocked?: Uint8Array): { field: Int16Array; ok: boolean; drawn: boolean } {
  if (m.start < 0 || m.base < 0) return { field: new Int16Array(m.w * m.h).fill(-1), ok: false, drawn: false }
  const p = field(m, m.base, true)
  const all = (f: Int16Array) => gatesOf(m).every(c => f[c] >= 0)
  if (all(p)) return { field: p, ok: true, drawn: true }
  const f = field(m, m.base, false, blocked)
  return { field: f, ok: all(f), drawn: false }
}

export function resizeMap(m: GameMap, w: number, h: number): GameMap {
  const o = emptyMap(w, h, (m.ground.find(g => g !== PATH && g !== WATER) ?? 0) as Ground)
  const mv = (i: number) => { if (i < 0) return -1; const x = i % m.w, z = (i / m.w) | 0; return x < w && z < h ? z * w + x : -1 }
  m.ground.forEach((_, i) => { const j = mv(i); if (j >= 0) { o.ground[j] = m.ground[i]; o.level[j] = m.level[i]; o.items[j] = m.items[i] } })
  o.start = mv(m.start); o.base = mv(m.base); o.spawn = mv(m.spawn); if (m.gates) o.gates = m.gates.map(mv).filter(c => c >= 0)
  if (m.flat) o.flat = true
  if (m.lanes) o.lanes = m.lanes.map(l => l.map(mv).filter(c => c >= 0)); if (m.camps) { o.camps = m.camps.map(mv).filter(c => c >= 0); if (m.sizes) o.sizes = m.sizes.filter((_, i) => mv(m.camps![i]) >= 0) } if (m.runes) o.runes = m.runes.map(mv).filter(c => c >= 0); if (m.pit !== undefined) o.pit = mv(m.pit); if (m.forts) o.forts = m.forts.map(f => ({ ...f, cell: mv(f.cell) })).filter(f => f.cell >= 0); if (m.bend) o.bend = true
  return o
}
/** Xaritaning barmoq izi: odam o‘zi o‘zgartirgan-o‘zgartirmaganini bilish uchun. */
export function mapSum(m: GameMap) { let h = 5381; for (const v of [m.ground, m.level, m.items, m.start, m.base, m.spawn, m.gates ?? [], ...(m.forts ? [m.forts] : [])]) for (const c of JSON.stringify(v)) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36) }

/** Uch yo‘l kartasidagi daryo o‘rtasi: x ulushidan z ulushi. DotA kichik xaritasidan o‘lchangan: tepa uchi yuqori yo‘lda qizillar minorasiga, pasti pastki yo‘lda ko‘klar minorasiga yaqin. Markazga nisbatan simmetrik. */
const BEND: [number, number][] = [[0, .165], [.11, .215], [.22, .285], [.335, .345], [.415, .43], [.5, .5]]
export function riverZ(x: number): number { if (x > .5) return 1 - riverZ(1 - x); for (let i = 1; i < BEND.length; i++) { const [a, p] = BEND[i - 1], [b, q] = BEND[i]; if (x <= b) { const t = (x - a) / (b - a); return p + (q - p) * t } } return .5 }
/** Nuqta qizillar yarmidami: musbat bo‘lsa ha. */
export const redSide = (m: { w: number; h: number; bend?: boolean }, x: number, z: number) => (m.bend ? riverZ(Math.max(0, Math.min(1, x / m.w))) : x / m.w) - z / m.h
