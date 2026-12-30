import { walkable } from './map'
import { reliefOf, type Relief } from './relief'
import type { GameMap } from './types'

export interface Pt { x: number; z: number }
/** Yuruvchining yarim eni. */
export const BODY = .2
const cellAt = (m: GameMap, x: number, z: number) => { const X = Math.floor(x), Z = Math.floor(z); return X < 0 || Z < 0 || X >= m.w || Z >= m.h ? -1 : Z * m.w + X }
/** a katakdan b katakka o‘tsa bo‘ladimi. */
export const passable = (m: GameMap, a: number, b: number, blocked?: Uint8Array) => b >= 0 && (b === a || (Math.abs(m.level[b] - m.level[a]) <= 1 && (b === m.start || walkable(m, b, blocked))))

/** Atrofdagi to‘siqlardan tashqariga itaradi. Burchaklar yumaloq hisoblanadi, shuning uchun ularga ilinib qolmaydi. */
function settle(m: GameMap, from: number, x: number, z: number, blocked?: Uint8Array): Pt | null {
  const c = cellAt(m, x, z); if (!passable(m, from, c, blocked)) return null
  const X = Math.floor(x), Z = Math.floor(z)
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const qx = X + a, qz = Z + b, q = qx < 0 || qz < 0 || qx >= m.w || qz >= m.h ? -1 : qz * m.w + qx; if (passable(m, c, q, blocked)) continue
    const nx = Math.max(qx, Math.min(qx + 1, x)), nz = Math.max(qz, Math.min(qz + 1, z)), dx = x - nx, dz = z - nz, d = Math.hypot(dx, dz)
    if (d >= BODY || d < 1e-6) continue
    x = nx + dx / d * BODY; z = nz + dz / d * BODY
  }
  return passable(m, from, cellAt(m, x, z), blocked) ? { x, z } : null
}
const shift = (m: GameMap, p: Pt, dx: number, dz: number, blocked?: Uint8Array): Pt => {
  const c = cellAt(m, p.x, p.z)
  return settle(m, c, p.x + dx, p.z + dz, blocked) ?? settle(m, c, p.x + dx, p.z, blocked) ?? settle(m, c, p.x, p.z + dz, blocked) ?? { x: p.x, z: p.z }
}
/** Bir qadam yuradi. To‘siqqa to‘g‘ri kelib qolsa, yaqin chetidan aylanib o‘tadi. */
export function walkStep(m: GameMap, p: Pt, dx: number, dz: number, blocked?: Uint8Array, round = true): Pt {
  const l = Math.hypot(dx, dz); if (l < 1e-7) return { x: p.x, z: p.z }
  const q = shift(m, p, dx, dz, blocked), ux = dx / l, uz = dz / l
  if (!round || (q.x - p.x) * ux + (q.z - p.z) * uz > l * .4) return q
  const c = cellAt(m, p.x, p.z)
  for (let s = .1; s <= .95; s += .1) for (const k of [1, -1]) {
    const sx = p.x - uz * s * k, sz = p.z + ux * s * k, sc = cellAt(m, sx, sz); if (!passable(m, c, sc, blocked)) continue
    const fx = sx + ux * .45, fz = sz + uz * .45; if (!passable(m, sc, cellAt(m, fx, fz), blocked)) continue
    const o = shift(m, p, -uz * l * k, ux * l * k, blocked); if (Math.hypot(o.x - p.x, o.z - p.z) > l * .3) return o
  }
  return q
}
/** Ikki nuqta orasi to‘g‘ri yurib o‘tsa bo‘ladigan ochiqmi (tana eni bilan). */
export function clearWalk(m: GameMap, a: Pt, b: Pt, blocked?: Uint8Array) {
  const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / .1), ux = (b.x - a.x) / (d || 1) * BODY, uz = (b.z - a.z) / (d || 1) * BODY
  for (const k of [-1, 0, 1]) { let c = cellAt(m, a.x, a.z); for (let i = 1; i <= n; i++) { const t = i / n, q = cellAt(m, a.x + (b.x - a.x) * t - uz * k, a.z + (b.z - a.z) * t + ux * k); if (q !== c && !passable(m, c, q, blocked)) return false; c = q } }
  return true
}
/** Eng qisqa yo‘l, 8 tomonga. Yetib bo‘lmasa, eng yaqin borsa bo‘ladigan joygacha olib boradi. */
export function findPath(m: GameMap, a: Pt, b: Pt, blocked?: Uint8Array): Pt[] {
  const from = cellAt(m, a.x, a.z), to = cellAt(m, b.x, b.z); if (from < 0) return []
  const N = m.w * m.h, cost = new Int32Array(N).fill(1e9), prev = new Int32Array(N).fill(-1), Q: number[][] = [[from]]; cost[from] = 0
  const X = (i: number) => i % m.w, Z = (i: number) => (i / m.w) | 0
  for (let k = 0; k < Q.length; k++) for (const c of Q[k] ?? []) {
    if (cost[c] !== k) continue; if (c === to) { k = Q.length; break }
    for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dz) continue; const x = X(c) + dx, z = Z(c) + dz; if (x < 0 || z < 0 || x >= m.w || z >= m.h) continue
      const q = z * m.w + x; if (!passable(m, c, q, blocked)) continue
      if (dx && dz) { const s1 = Z(c) * m.w + x, s2 = z * m.w + X(c); if (!passable(m, c, s1, blocked) || !passable(m, c, s2, blocked) || !passable(m, s1, q, blocked) || !passable(m, s2, q, blocked)) continue }
      const v = k + (dx && dz ? 14 : 10); if (v < cost[q]) { cost[q] = v; prev[q] = c; (Q[v] ??= []).push(q) }
    }
  }
  let end = to
  if (to < 0 || cost[to] >= 1e9) { let bd = 1e9; for (let i = 0; i < N; i++) if (cost[i] < 1e9) { const d = Math.hypot(X(i) + .5 - b.x, Z(i) + .5 - b.z) + cost[i] * .0005; if (d < bd) { bd = d; end = i } } }
  const cells: number[] = []; for (let c = end; c >= 0; c = prev[c]) cells.push(c); cells.reverse()
  const pts: Pt[] = cells.slice(1).map(c => ({ x: X(c) + .5, z: Z(c) + .5 }))
  // Oxirgi nuqta: aynan bosilgan joy yoki katakning unga eng yaqin cheti
  const ex = X(end), ez = Z(end), last = settle(m, end, Math.max(ex + BODY, Math.min(ex + 1 - BODY, b.x)), Math.max(ez + BODY, Math.min(ez + 1 - BODY, b.z)), blocked); if (last) { if (pts.length) pts.pop(); pts.push(last) }
  // Keraksiz burilishlarni olib tashlaydi
  const out: Pt[] = []; let p = a
  for (let i = 0; i < pts.length;) { let j = pts.length - 1; while (j > i && !clearWalk(m, p, pts[j], blocked)) j--; out.push(p = pts[j]); i = j + 1 }
  return out
}

export interface Foe extends Pt { id: number; dead: number; caught?: boolean }
/** Bosilgan joyga (yoki dushman ortidan) yurgizadi. Natijasi oddiy boshqaruv yo‘nalishi, shuning uchun onlayn o‘yinda ham ishlaydi. */
export class Walker {
  path: Pt[] = []; goal: Pt | null = null; follow = -1
  private range = 0; private think = 0; private best = 1e9; private still = 0; private tries = 0
  go(m: GameMap, u: Pt, to: Pt, blocked?: Uint8Array) { this.follow = -1; this.goal = to; this.tries = 0; this.plan(m, u, blocked) }
  chase(id: number, range: number) { this.follow = id; this.range = range; this.goal = null; this.path = []; this.think = 0; this.tries = 0 }
  stop() { this.path = []; this.goal = null; this.follow = -1 }
  get active() { return this.path.length > 0 || this.follow >= 0 }
  private plan(m: GameMap, u: Pt, blocked?: Uint8Array) { this.path = this.goal ? findPath(m, u, this.goal, blocked) : []; this.best = 1e9; this.still = 0 }
  steer(m: GameMap, u: Pt, dt: number, foes: Foe[], blocked?: Uint8Array): Pt | null {
    if (this.follow >= 0) {
      const e = foes.find(f => f.id === this.follow); if (!e || e.dead >= 0 || e.caught) { this.stop(); return null }
      if (Math.hypot(e.x - u.x, e.z - u.z) < this.range) { this.path = []; this.think = 0; return { x: 0, z: 0 } }
      if ((this.think -= dt) <= 0) { this.think = .25; this.goal = { x: e.x, z: e.z }; const s = this.still, t = this.tries; this.plan(m, u, blocked); this.still = s; this.tries = t }
    }
    while (this.path.length && Math.hypot(this.path[0].x - u.x, this.path[0].z - u.z) < (this.path.length > 1 ? .16 : .09)) { this.path.shift(); this.best = 1e9 }
    if (!this.path.length) { if (this.follow < 0) this.goal = null; return this.follow >= 0 ? { x: 0, z: 0 } : null }
    const p = this.path[0], dx = p.x - u.x, dz = p.z - u.z, d = Math.hypot(dx, dz)
    if (d < this.best - .02) { this.best = d; this.still = 0 } else if ((this.still += dt) > .45) { if (++this.tries > 4) { this.stop(); return null } this.plan(m, u, blocked) }
    const k = this.path.length === 1 && d < .22 ? .7 : 1; return { x: dx / d * k, z: dz / d * k }
  }
}

/** Nur yerdagi qaysi nuqtaga tushganini topadi. */
export function pickPoint(m: GameMap, o: { x: number; y: number; z: number }, d: { x: number; y: number; z: number }, r: Relief = reliefOf(m)): Pt & { cell: number } | null {
  // Yuqoridan pastga qarab nur bo‘ylab yurib, birinchi tekkan nuqtani oladi
  const t1 = (-.5 - o.y) / d.y; let hit: (Pt & { cell: number }) | null = null
  for (let t = (1.6 - o.y) / d.y; t <= t1; t += .03) { const x = o.x + d.x * t, z = o.z + d.z * t; if (o.y + d.y * t <= Math.max(r.at(x, z), r.sea(x, z) - .02)) { const cell = cellAt(m, x, z); hit = cell >= 0 ? { x, z, cell } : null; break } }
  return hit
}
