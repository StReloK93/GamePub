import { field, neighbours, PATH, walkable, WATER } from './map'
import type { FortSpot, GameMap } from './types'

/** Yurak darajasi: qulasa o‘yin tugaydi. */
export const CORE = 5
/** 1- va 2-minora yo‘lning qaysi ulushida: qisqa yon yo‘l, o‘rta, uzun yon yo‘l. Yon yo‘llar atayin teng emas: biri xavfsiz, biri qiyin. */
const LAY = [[.31, .2], [.36, .24], [.46, .24]]
const at = (m: GameMap, c: number) => ({ x: c % m.w + .5, z: ((c / m.w) | 0) + .5 })
export const fortKey = (f: Pick<FortSpot, 'team' | 'lane' | 'tier' | 'rax'> & { cell?: number }, n = 0) => `${f.team}:${f.lane}:${f.tier}:${f.rax ?? 't'}:${n}`
/** Binoning xaritadagi kattaligi. */
export const fortSize = (tier: number, rax: unknown, model?: string) => tier === CORE ? model === 'sehrli-kristall' ? 2.8 : 2.1 : rax !== undefined ? 1.45 : 1.3
export const routesOf = (m: GameMap) => (m.lanes?.length ? m.lanes : [[]]).map(l => [m.spawn, ...l, m.start])

/** Qadamma-qadam pastga: masofalar maydoni bo‘ylab keyingi katak. */
const next = (m: GameMap, f: Int16Array, c: number) => { let b = -1; for (const q of neighbours(m, c)) if (f[q] >= 0 && (b < 0 || f[q] < f[b]) && Math.abs(m.level[q] - m.level[c]) <= 1) b = q; return b }
/** Bir nuqtadan ikkinchisiga yurib o‘tiladigan kataklar. */
export function walkWay(m: GameMap, r: number[]) { const o = [r[0]]; for (let k = 1; k < r.length; k++) { const f = field(m, r[k], false); let c = o.at(-1)!; for (let g = 0; g < 400 && f[c] > 0; g++) { c = next(m, f, c); if (c < 0) break; o.push(c) } } return o }
/** Uydan R kattalikda uzoqlashgan birinchi qadam. */
export function awayStep(m: GameMap, P: number[], R: number) { const h = at(m, P[0]), K = Math.max(m.w, m.h) / 64, k = P.findIndex(c => { const q = at(m, c); return Math.hypot(q.x - h.x, q.z - h.z) >= R * K }); return k < 0 ? Math.round(P.length * .1) : k }

/** Binolarning odatdagi joyi: yurak va ikki minorasi uyda, 3-minora darvozada, ikki kazarma uning orqasida yonma-yon, 1–2-minoralar yo‘l o‘rtasida. */
export function autoForts(m: GameMap, towers = true): FortSpot[] {
  const out: FortSpot[] = [], w = m.w, blocked = new Uint8Array(w * m.h), K = Math.max(w, m.h) / 64, routes = routesOf(m); if (m.spawn < 0 || m.start < 0) return out
  const raise = (s: FortSpot) => { if (s.cell >= 0) { blocked[s.cell] = 1; out.push(s) } }
  const near = (c: number, X: number, Z: number, d: number) => { const q = at(m, c); return Math.hypot(q.x - X, q.z - Z) < d }
  /* Boshqa binoga yopishmagan eng yaqin bo‘sh katak */ const free = (x: number, z: number, gap = 1.6) => { let c = m.spawn, bs = 1e9; for (let i = 0; i < w * m.h; i++) { const X = i % w + .5, Z = ((i / w) | 0) + .5, q = Math.hypot(X - x, Z - z) + (out.some(f => near(f.cell, X, Z, gap)) ? 9 : 0); if (q < bs && walkable(m, i, blocked)) { bs = q; c = i } } return c }
  /* Yo‘lning qoq o‘rtasi, ikki yonidan o‘tsa bo‘ladi. Yo‘l tor bo‘lsa chetida */ const middle = (P: number[], k: number) => {
    const p = P[Math.min(P.length - 1, k)], x = p % w, z = (p / w) | 0, road = (X: number, Z: number) => X >= 0 && Z >= 0 && X < w && Z < m.h && (m.ground[Z * w + X] === PATH || m.level[Z * w + X] === 2) && walkable(m, Z * w + X, blocked)
    const room = (X: number, Z: number) => { for (let r = 1; r < 5; r++) for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.max(Math.abs(a), Math.abs(b)) === r && Math.hypot(a, b) < r + .5 && !road(X + a, Z + b)) return Math.hypot(a, b); return 5 }
    let best = -1, bs = -1e9; for (let Z = z - 4; Z <= z + 4; Z++) for (let X = x - 4; X <= x + 4; X++) { if (!road(X, Z)) continue; const q = room(X, Z), v = q * 2 - Math.hypot(X - x, Z - z) * (m.ground[p] === PATH ? .6 : 1.3); if (q >= 2 && v > bs) { bs = v; best = Z * w + X } }
    return best < 0 ? edge(P, k) : best
  }
  const edge = (P: number[], k: number) => {
    const p = P[Math.min(P.length - 1, k)], x = p % w, z = (p / w) | 0, a = P[Math.max(0, k - 5)], b = P[Math.min(P.length - 1, k + 5)], dx = b % w - a % w, dz = ((b / w) | 0) - ((a / w) | 0), l = Math.hypot(dx, dz) || 1; let best = -1, bs = 1e9
    for (let Z = z - 4; Z <= z + 4; Z++) for (let X = x - 4; X <= x + 4; X++) {
      const c = Z * w + X; if (X < 1 || Z < 1 || X >= w - 1 || Z >= m.h - 1 || m.ground[c] === WATER || blocked[c]) continue
      const on = m.ground[c] === PATH || neighbours(m, c).some(q => m.ground[q] === PATH) ? 0 : 1.2, along = Math.abs((X - x) * dx + (Z - z) * dz) / l, d = Math.hypot(X - x, Z - z), v = Math.abs(d - 2.1) + along * .8 + on + (m.ground[c] === PATH ? 9 : 0) + (m.items[c] ? .6 : 0) + Math.abs(m.level[c] - m.level[p]) * 2 + (walkable(m, c) || neighbours(m, c).some(q => walkable(m, q)) ? 0 : 5) + (out.some(f => near(f.cell, X + .5, Z + .5, 1.7)) ? 8 : 0); if (v < bs) { bs = v; best = c }
    }
    return best
  }
  for (const team of [0, 1] as const) {
    const ways = routes.map(r => walkWay(m, team ? [...r].reverse() : r)), home = at(m, team ? m.start : m.spawn), P0 = ways[ways.length >> 1], h = at(m, P0[awayStep(m, P0, 12)] ?? P0[0]), dx = h.x - home.x, dz = h.z - home.z, l = Math.hypot(dx, dz) || 1, spot = (d: number, q: number) => free(home.x + (dx * d + dz * q) / l, home.z + (dz * d - dx * q) / l)
    raise({ team, lane: -1, tier: CORE, cell: spot(5 * K, 0) }); if (towers) for (const q of [-1.35, 1.35]) raise({ team, lane: -1, tier: 4, cell: spot(6.1 * K, q * K) })
    ways.forEach((P, lane) => {
      const k3 = awayStep(m, P, 10.9), L = LAY[lane === 1 || ways.length !== 3 ? 1 : (lane === 0) === (team === 0) ? 0 : 2]; if (towers) for (const tier of [1, 2, 3]) raise({ team, lane, tier, cell: middle(P, tier === 3 ? k3 : Math.round(P.length * L[tier - 1])) })
      // Kazarmalar minora orqasida yonma-yon: orasidan qo‘shin bemalol o‘tadi
      const T = at(m, towers ? out.at(-1)!.cell : P[k3]), b = at(m, P[Math.max(0, k3 - 9)]), ax = b.x - T.x, az = b.z - T.z, n = Math.hypot(ax, az) || 1; for (const rax of [0, 1] as const) { const q = rax ? -1.9 : 1.9; raise({ team, lane, tier: 3, rax, cell: free(T.x + (ax * 3 - az * q) / n, T.z + (az * 3 + ax * q) / n, 2.4) }) }
    })
  }
  return out
}
/** Xaritadagi binolar: odam redaktorda surganlari o‘z joyida, qolgani odatdagidek. */
export function fortsOf(m: GameMap, towers = true): FortSpot[] {
  const A = autoForts(m, towers); if (!m.forts?.length) return A; const n = new Map<string, number>(), key = (f: FortSpot) => { const k = fortKey(f), i = n.get(k) ?? 0; n.set(k, i + 1); return fortKey(f, i) }, own = new Map(m.forts.map(f => [key(f), f.cell])); n.clear()
  return A.map(f => { const c = own.get(key(f)); return c !== undefined && c >= 0 && c < m.w * m.h && m.ground[c] !== WATER ? { ...f, cell: c } : f })
}
/** Yo‘l uzunligi qadam soni emas, haqiqiy masofa bo‘yicha: qiyshiq yo‘ldagi zinapoya cho‘zib yubormaydi. */
const span = (m: GameMap, P: number[], a: number, b: number) => { let d = 0; for (let i = a; i < b; i += 8) { const p = at(m, P[i]), q = at(m, P[Math.min(b, i + 8)]); d += Math.hypot(p.x - q.x, p.z - q.z) } return d }
/** Qo‘shinlar ikki birinchi minoraning qoq o‘rtasida uchrashishi uchun yo‘li qisqaroq tomon necha katak kechroq yurishi kerak: [ko‘k, qizil]. */
export function headStart(m: GameMap, P: number[], doors: [number, number], t1: [number, number]): [number, number] {
  const idx = (c: number) => { const q = at(m, c); let b = 0, bd = 1e9; P.forEach((p, i) => { const a = at(m, p), d = Math.hypot(a.x - q.x, a.z - q.z); if (d < bd) { bd = d; b = i } }); return b }, [a, b] = t1.map(idx), [i, j] = doors.map(idx); if (a >= b) return [0, 0]
  let k = a; const all = span(m, P, a, b); while (k < b && span(m, P, a, k) < all / 2) k++; const L = span(m, P, Math.min(i, k), k), R = span(m, P, k, Math.max(j, k)); return [Math.max(0, R - L), Math.max(0, L - R)]
}
