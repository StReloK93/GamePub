import { describe, expect, it } from 'vitest'
import { starterAssets } from '../src/domain/assets'
import { gameFrom, TEMPLATES } from '../src/domain/blocks'
import { starterCharacters } from '../src/domain/characters'
import { generateMap, PLANS, THEMES } from '../src/domain/levels'
import { field, neighbours } from '../src/domain/map'
import { Sim } from '../src/domain/sim'
import { rng } from '../src/domain/util'
import { findPath, Walker, walkStep } from '../src/domain/walk'
const C = starterCharacters(), A = starterAssets(), am = new Map(A.map(a => [a.id, a])), cm = new Map(starterCharacters().map(c => [c.id, c]))
describe('yurish', () => {
  it('bosilgan joyga tiqilmasdan yetib boradi', () => {
    const r = rng(4); let n = 0, bad = 0, slow = 0
    for (let k = 0; k < 40; k++) {
      const m = generateMap({ w: 20 + k % 3 * 6, h: 15 + k % 3 * 5, theme: THEMES[k % 4].id, plan: PLANS[k % PLANS.length].id, seed: k + 1 }, A), W = m.w, f = field(m, m.spawn, false), cells = [...f.keys()].filter(i => f[i] >= 0), at = (i: number) => ({ x: i % W + .1 + r() * .8, z: ((i / W) | 0) + .1 + r() * .8 })
      let u = { x: m.spawn % W + .5, z: ((m.spawn / W) | 0) + .5 }; const w = new Walker()
      for (let j = 0; j < 12; j++) {
        const to = at(cells[Math.floor(r() * cells.length)]); w.go(m, u, to); let len = 0, p = u; for (const q of w.path) { len += Math.hypot(q.x - p.x, q.z - p.z); p = q }
        let t = 0; while (w.active && t < 60) { const v = w.steer(m, u, 1 / 60, []); if (v) u = walkStep(m, u, v.x * 3 / 60, v.z * 3 / 60); t += 1 / 60 }
        n++; if (Math.hypot(u.x - to.x, u.z - to.z) > .4) bad++; else if (t > len / 3 * 1.15 + .4) slow++
      }
    }
    console.log('yurishlar', n, 'yetmagan', bad, 'sekin', slow); expect(bad).toBe(0); expect(slow / n).toBeLessThan(.02)
  })
  it('daraxt yoki suv bosilsa, eng yaqin joyga boradi', () => { const m = generateMap({ w: 20, h: 15, theme: 'forest', path: false, seed: 3 }, A), F = field(m, m.spawn, false), c = m.items.findIndex((q, i) => q === 'oak' && neighbours(m, i).some(n => F[n] > 0)), p = findPath(m, { x: m.spawn % 20 + .5, z: ((m.spawn / 20) | 0) + .5 }, { x: c % 20 + .5, z: ((c / 20) | 0) + .5 }).at(-1)!; expect(Math.hypot(p.x - c % 20 - .5, p.z - ((c / 20) | 0) - .5)).toBeLessThan(1.4) })
  it('klaviatura: yakka daraxtga to‘g‘ri yursa, aylanib o‘tadi', () => {
    const g = gameFrom(TEMPLATES[3], { assets: A, characters: C }), s = new Sim(g, cm, am); const m = s.map; m.items.fill(null); m.level.fill(0); m.ground.fill(0); m.items[5 * m.w + 8] = 'oak'
    for (const off of [-.3, 0, .01, .3]) { let u = { x: 4.5, z: 5.5 + off }; for (let i = 0; i < 180; i++) u = walkStep(m, u, .05, 0); expect(u.x).toBeGreaterThan(10) }
  })
  it('yo‘l topish tez', () => { const m = generateMap({ w: 40, h: 40, theme: 'forest', path: false, seed: 9 }, A), t = performance.now(); for (let i = 0; i < 100; i++) findPath(m, { x: m.spawn % 40 + .5, z: ((m.spawn / 40) | 0) + .5 }, { x: 38.5, z: 38.5 }); const ms = (performance.now() - t) / 100; console.log('yo‘l', ms.toFixed(2), 'ms'); expect(ms).toBeLessThan(5) })
})
