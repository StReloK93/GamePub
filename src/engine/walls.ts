import type { AssetDef, GameMap } from '../domain/types'
import { LEVEL_H } from '../domain/map'
import { hash } from '../domain/util'
import { MAT } from './surface'
import { Color } from 'three'
import { col, Tris } from './terrain'

/** Yaxlit devor: yonma-yon turgan kataklar bitta devorga qo‘shiladi. */
export const isJoined = (d: AssetDef | null | undefined): boolean => !!d && d.kind === 'fence' && d.form === 3 && !d.model
export const wallHeight = (d: AssetDef) => .5 + d.shape.a * .5
const IN = '#33313d'
/** Soya tomoni ko‘karib ketmasin: rangi biroz iliqroq */
const W = new Map<string, string>(), warm = (c: string) => { let k = W.get(c); if (!k) W.set(c, k = '#' + new Color(c).multiply(new Color(1.25, 1.05, .62)).getHexString()); return k }
const SIDE = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const
export interface Torch { x: number; y: number; z: number; c: string }
/** Hamma yaxlit devorlar bitta shaklda (bitta chizish buyrug‘i). torches: mash’ala osiladigan devor yuzlari. */
export function wallMesh(m: GameMap, assets: Map<string, AssetDef>, lit: boolean): { geo: import('three').BufferGeometry; torches: Torch[] } | null {
  const t = new Tris(), at = (x: number, z: number) => { if (x < 0 || z < 0 || x >= m.w || z >= m.h) return null; const id = m.items[z * m.w + x], d = id ? assets.get(id) : null; return d && isJoined(d) ? d : null }, torches: Torch[] = []; let any = false, M: number = MAT.rock
  const quad = (a: number[], b: number[], c: number[], d: number[], n: readonly number[], color: string, k: number, k2 = k, mat: number = M) => { const C = col(color), q = [a, b, c, d].map((p, i) => t.vert(p[0], p[1], p[2], n[0], n[1], n[2], C, i < 2 ? k : k2, 0, 0, 0, mat)); t.ix.push(q[0], q[1], q[2], q[0], q[2], q[3]) }
  for (let z = 0; z < m.h; z++) for (let x = 0; x < m.w; x++) {
    const d = at(x, z); if (!d) continue; any = true; const br = d.id === 'gisht'; M = br ? MAT.brick : MAT.rock
    const y = m.level[z * m.w + x] * LEVEL_H, H = y + wallHeight(d), L = H - .15, e = .045, i = z * m.w + x, wall0 = d.colors.main, cap0 = d.colors.second, [px, pz, nx, nz] = SIDE.map(([a, b]) => !at(x + a, z + b)).map(v => v ? e : 0), v = .95 + hash(i) * .12
    // Tepasi: yo‘lakka qaragan devor yorug‘, devorlar ichi to‘q — yo‘laklar shakli bir qarashda o‘qiladi
    const x0 = x - nx, x1 = x + 1 + px, z0 = z - nz, z1 = z + 1 + pz; 
    const top = (a0: number, b0: number, a1: number, b1: number, on: boolean) => quad([a0, H, b0], [a0, H, b1], [a1, H, b1], [a1, H, b0], [0, 1, 0], on ? cap0 : IN, on ? v : 1, on ? v : 1, on ? M : MAT.rock), c = [!at(x - 1, z - 1), !at(x + 1, z - 1), !at(x - 1, z + 1), !at(x + 1, z + 1)]
    // To‘q ich faqat qalin devorda: ingichka devorning burchagi ham boshdan-oyoq yorug‘
    const mass = [[-1, -1], [1, -1], [-1, 1], [1, 1]].some(([a, b]) => at(x + a, z) && at(x, z + b) && at(x + a, z + b))
    if ((nx && px) || (nz && pz)) top(x0, z0, x1, z1, true); else if (!nx && !px && !nz && !pz && !c.some(Boolean)) top(x0, z0, x1, z1, false)
    else { const X = [x0, x + .3, x + .7, x1], Z = [z0, z + .3, z + .7, z1]; for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) top(X[a], Z[b], X[a + 1], Z[b + 1], (a === 0 && !!nx) || (a === 2 && !!px) || (b === 0 && !!nz) || (b === 2 && !!pz) || (a !== 1 && b !== 1 && c[(b ? 2 : 0) + (a ? 1 : 0)]) || !mass) }
    SIDE.forEach(([a, b], s) => {
      if (at(x + a, z + b)) return
      // Yuzning ikki uchi (tashqaridan qaraganda chapdan o‘ngga)
      const G = a > 0 ? 1.7 : 1, wall = a > 0 ? warm(wall0) : wall0, cap = a > 0 ? warm(cap0) : cap0, p = (u: number, o: number, h: number) => a ? [a > 0 ? x + 1 + o : x - o, h, a > 0 ? z + 1 - u : z + u] : [b > 0 ? x + u : x + 1 - u, h, b > 0 ? z + 1 + o : z - o], n = [a, 0, b] as const, [u0, u1] = [a > 0 ? -pz : a < 0 ? -nz : b > 0 ? -nx : -px, 1 + (a > 0 ? nz : a < 0 ? pz : b > 0 ? px : nx)]
      quad(p(u0, e, L), p(u1, e, L), p(u1, e, H), p(u0, e, H), n, cap, .74 * v * G); quad(p(u0, 0, L), p(u1, 0, L), p(u1, e, L), p(u0, e, L), [0, -1, 0], wall, .3)
      // G‘isht qatorlari: choklar siljib turadi
      const y0 = y - .15, R = 4; for (let j = 0; j < R; j++) { const h0 = j ? y + (L - y) * j / R : y0, h1 = y + (L - y) * (j + 1) / R, o = j % 2 ? .25 : 0; for (const [g0, g1] of j % 2 ? [[0, .25], [.25, .75], [.75, 1]] : [[0, .5], [.5, 1]]) { const k = (.78 + hash(i * 3 + s * 7 + j * 13 + (g0 + o) * 31) * (br ? .16 : .34)) * (j ? 1 : .8) * G; quad(p(g0, 0, h0), p(g1, 0, h0), p(g1, 0, h1), p(g0, 0, h1), n, wall, j ? k : k * .62, k) } }
      if ((lit || d.id === 'qora-devor') && (a > 0 || b > 0) && hash(i * 1.7 + s) < .16 && !torches.some(q => Math.hypot(q.x - x, q.z - z) < 4)) { const c = p(.5, .12, L - .08); torches.push({ x: c[0], y: c[1], z: c[2], c: d.colors.accent }) }
    })
  }
  return any ? { geo: t.build({ color: true, mat: true }), torches } : null
}
