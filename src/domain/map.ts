import type { AssetDef, GameMap, Ground } from './types'
import { hash, pick, rng } from './util'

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
const step = (m: GameMap, a: number, b: number) => Math.abs(m.level[a] - m.level[b]) <= 1
export const walkable = (m: GameMap, i: number, blocked?: Uint8Array) => m.ground[i] !== WATER && !m.items[i] && !blocked?.[i]

/** Nishongacha masofalar maydoni. onlyPath: faqat yo‘l kataklari bo‘ylab. -1 = yetib bo‘lmaydi. */
export function field(m: GameMap, target: number | number[], onlyPath: boolean, blocked?: Uint8Array): Int16Array {
  const d = new Int16Array(m.w * m.h).fill(-1), q = (Array.isArray(target) ? target : [target]).filter(t => t >= 0)
  for (const t of q) d[t] = 0
  for (let k = 0; k < q.length; k++) for (const n of neighbours(m, q[k])) {
    if (d[n] >= 0 || !step(m, q[k], n) || !(n === m.start || walkable(m, n, blocked)) || (onlyPath && m.ground[n] !== PATH && n !== m.start)) continue
    d[n] = d[q[k]] + 1; q.push(n)
  }
  return d
}
/** Dushman yo‘li: chizilgan yo‘l bo‘lsa faqat undan, bo‘lmasa ochiq yerdan yuradi. */
export function route(m: GameMap, blocked?: Uint8Array): { field: Int16Array; ok: boolean; drawn: boolean } {
  if (m.start < 0 || m.base < 0) return { field: new Int16Array(m.w * m.h).fill(-1), ok: false, drawn: false }
  const p = field(m, m.base, true)
  if (p[m.start] >= 0) return { field: p, ok: true, drawn: true }
  const f = field(m, m.base, false, blocked)
  return { field: f, ok: f[m.start] >= 0, drawn: false }
}

export type Theme = 'forest' | 'desert' | 'snow' | 'stone'
export const THEMES: { id: Theme; name: string }[] = [{ id: 'forest', name: 'O‘rmon' }, { id: 'desert', name: 'Cho‘l' }, { id: 'snow', name: 'Qorli' }, { id: 'stone', name: 'Tog‘li' }]
export interface GenOptions { w: number; h: number; theme: Theme; path: boolean; seed: number; /** Yashirinish uchun baland o‘t va ko‘proq to‘siq */ hide?: boolean; /** Yig‘iladigan daraxt, tosh va mevali butalar ko‘p */ wild?: boolean }

export function generateMap(o: GenOptions, assets: AssetDef[]): GameMap {
  const r = rng(o.seed), { w, h } = o, main: Ground = ({ forest: 0, desert: 3, snow: 4, stone: 5 } as const)[o.theme], m = emptyMap(w, h, main)
  const at = (x: number, z: number) => z * w + x, near = new Uint8Array(w * h)
  // Yo‘l: chapdan o‘ngga ilon izi
  if (o.path) {
    let z = 1 + Math.floor(r() * (h - 2)), x = 0
    const cells: number[] = [at(x, z)], turns = Math.max(2, Math.floor(w / 5))
    for (let t = 1; t <= turns; t++) {
      const tx = Math.round((w - 2) * t / turns); while (x < tx) cells.push(at(++x, z))
      if (t < turns) { let nz = z, g = 0; while (Math.abs(nz - z) < Math.min(3, h / 3) && g++ < 30) nz = 1 + Math.floor(r() * (h - 2)); while (z !== nz) { z += Math.sign(nz - z); cells.push(at(x, z)) } }
    }
    for (const c of cells) { m.ground[c] = PATH; near[c] = 1; for (const n of neighbours(m, c)) near[n] = Math.max(near[n], 1) }
    m.start = cells[0]; m.base = cells.at(-1)!
  } else { m.start = at(1, 1); m.base = at(w - 3, h - 3) }
  m.spawn = o.path ? neighbours(m, m.base).find(n => m.ground[n] !== PATH) ?? at(w >> 1, h >> 1) : at(w >> 1, h >> 1)
  for (const c of [m.start, m.base, m.spawn]) { near[c] = 1; for (const n of neighbours(m, c)) near[n] = 1 }
  // Qahramon chuqurda qolmasin: atrofida ochiq maydoncha
  if (!o.path) for (let i = 0; i < w * h; i++) if (Math.hypot(i % w - m.spawn % w, ((i / w) | 0) - ((m.spawn / w) | 0)) < 2.6) near[i] = 1
  // Qahramon turgan joy: tosh yotqizilgan maydoncha
  if (!o.path && !o.hide) for (let i = 0; i < w * h; i++) if (Math.hypot(i % w - m.spawn % w, ((i / w) | 0) - ((m.spawn / w) | 0)) < 1.9) m.ground[i] = PATH
  // Tepaliklar va hovuzlar
  const blob = (cx: number, cz: number, R: number, fn: (i: number) => void) => { for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) { const i = at(x, z); if (!near[i] && Math.hypot(x - cx, z - cz) < R * (.8 + hash(i + o.seed) * .4)) fn(i) } }
  const n = Math.max(2, Math.round(w * h / 55))
  for (let k = 0; k < n; k++) { const x = r() * w, z = r() * h, R = 1.3 + r() * 1.6; blob(x, z, R, i => { m.level[i] = Math.max(m.level[i], 1) }); if (r() < .5) blob(x, z, R * .55, i => { m.level[i] = 2 }) }
  if (o.theme !== 'stone') for (let k = 0; k < n / 2; k++) blob(r() * w, r() * h, 1.2 + r() * 1.1, i => { m.ground[i] = WATER; m.level[i] = 0 })
  if (o.theme === 'forest') for (let i = 0; i < w * h; i++) if (m.ground[i] === 0 && neighbours(m, i).some(q => m.ground[q] === WATER) && r() < .55) m.ground[i] = 3
  if (o.hide || o.wild) for (let k = 0; k < n * (o.hide ? 3 : .8); k++) blob(r() * w, r() * h, .9 + r() * .9, i => { if (m.ground[i] !== WATER && !m.level[i]) m.ground[i] = GRASS })
  // Bezaklar
  const kinds = { forest: ['pine', 'oak', 'oak', 'rock'], desert: ['palm', 'rock', 'rock', 'crystal'], snow: ['pine', 'pine', 'rock', 'crystal'], stone: ['rock', 'rock', 'crystal', 'pine'] }[o.theme].concat(o.wild ? ['berry', 'berry', 'rock', 'oak'] : o.hide ? ['box', 'ruin', 'fence'] : []).filter(id => assets.some(a => a.id === id))
  const free = (i: number) => !near[i] && m.ground[i] !== WATER && m.ground[i] !== GRASS && !m.items[i]
  // Bezaklar to‘da-to‘da turadi, orasida ochiq maydonlar qoladi
  const clump = (i: number) => hash(((i % w) / 3 | 0) * 7 + (((i / w) | 0) / 3 | 0) * 31 + o.seed) < .5 ? .3 : 1.75
  const dens = o.path ? .3 : o.hide ? .24 : o.wild ? .22 : .16
  if (kinds.length) for (let i = 0; i < w * h; i++) if (free(i) && r() < dens * (o.hide ? 1 : clump(i)) * (m.level[i] ? 1.3 : 1) * (o.path && neighbours(m, i).some(q => near[q]) ? .35 : 1)) m.items[i] = pick(r, kinds)
  const town = { forest: ['hovli', 'bozor', 'mill', 'lamp', 'lamp'], desert: ['hovli', 'hovli', 'bozor', 'ruin', 'lamp', 'lamp'], snow: ['house', 'house', 'lamp', 'lamp'], stone: ['hovli', 'ruin', 'ruin', 'lamp', 'lamp'] }[o.theme]
  for (const id of town) if ( assets.some(a => a.id === id)) { const c = [...Array(w * h).keys()].filter(i => free(i) && m.level[i] < 2 && i % w > 0 && i >= w); if (c.length) m.items[pick(r, c)] = id }
  // Daraxt yoki suv yo‘lni to‘sib qo‘ysa, boshqa urug‘ bilan qayta chizamiz
  return route(m).ok && field(m, m.spawn, false)[m.start] >= 0 ? m : generateMap({ ...o, seed: o.seed + 9973 }, assets)
}
export function resizeMap(m: GameMap, w: number, h: number): GameMap {
  const o = emptyMap(w, h, (m.ground.find(g => g !== PATH && g !== WATER) ?? 0) as Ground)
  const mv = (i: number) => { if (i < 0) return -1; const x = i % m.w, z = (i / m.w) | 0; return x < w && z < h ? z * w + x : -1 }
  m.ground.forEach((_, i) => { const j = mv(i); if (j >= 0) { o.ground[j] = m.ground[i]; o.level[j] = m.level[i]; o.items[j] = m.items[i] } })
  o.start = mv(m.start); o.base = mv(m.base); o.spawn = mv(m.spawn)
  return o
}
