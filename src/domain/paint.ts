import type { GameMap } from './types'
import { neighbours } from './map'

/** Chizish shakllari: mo‘yqalam, chiziq, to‘rtburchak va to‘ldirish. */
export type Shape = 'brush' | 'line' | 'box' | 'fill'
const inside = (m: GameMap, x: number, z: number) => x >= 0 && z >= 0 && x < m.w && z < m.h
/** c atrofidagi size×size kataklar. */
export function brushCells(m: GameMap, c: number, size: number) {
  const R = (size - 1) / 2, cx = c % m.w, cz = (c / m.w) | 0, o: number[] = []
  for (let z = cz - R; z <= cz + R; z++) for (let x = cx - R; x <= cx + R; x++) if (inside(m, x, z)) o.push(z * m.w + x)
  return o
}
/** Ikki katak orasidagi uzluksiz chiziq: yo‘l uchun ham yaraydi, kataklar yonma-yon tegib turadi. */
export function lineCells(m: GameMap, a: number, b: number, size = 1) {
  let x = a % m.w, z = (a / m.w) | 0; const X = b % m.w, Z = (b / m.w) | 0, dx = Math.abs(X - x), dz = Math.abs(Z - z), o = new Set(brushCells(m, a, size)); let i = 0, k = 0
  while (i < dx || k < dz) { if (k >= dz || (i < dx && (i + .5) * dz < (k + .5) * dx)) { x += Math.sign(X - x); i++ } else { z += Math.sign(Z - z); k++ } for (const c of brushCells(m, z * m.w + x, size)) o.add(c) }
  return [...o]
}
export function boxCells(m: GameMap, a: number, b: number) {
  const x0 = Math.min(a % m.w, b % m.w), x1 = Math.max(a % m.w, b % m.w), z0 = Math.min((a / m.w) | 0, (b / m.w) | 0), z1 = Math.max((a / m.w) | 0, (b / m.w) | 0), o: number[] = []
  for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) o.push(z * m.w + x)
  return o
}
/** Boshlangan katakka o‘xshagan, bir-biriga tegib turgan kataklar. */
export function fillCells(m: GameMap, c: number, same: (i: number) => boolean) {
  const seen = new Set([c]), q = [c]; for (let k = 0; k < q.length; k++) for (const n of neighbours(m, q[k])) if (!seen.has(n) && same(n)) { seen.add(n); q.push(n) }
  return q
}
