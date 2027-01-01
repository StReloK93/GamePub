import { describe, expect, it } from 'vitest'
import { starterAssets } from '../src/domain/assets'
import { gameFrom, TEMPLATES } from '../src/domain/blocks'
import { starterCharacters } from '../src/domain/characters'
import { fullPrice, lanePlan } from '../src/domain/items'
import { SHOPS } from '../src/domain/shops'
import en from '../src/lang/en.json'
import ru from '../src/lang/ru.json'
import { Sim } from '../src/domain/sim'
// @ts-expect-error oddiy .mjs fayl
import { til } from '../tools/til.mjs'
const lanes = () => { const g = gameFrom(TEMPLATES.find(t => t.id === 'lanes')!, { assets: starterAssets(), characters: starterCharacters() }); return new Sim(g, new Map(g.characters.map(c => [c.id, c])), new Map(g.assets.map(a => [a.id, a])), { seed: 3 }) }
describe('uch yo‘l do‘koni', () => {
  it('uyda darrov, uzoqda faqat kuryer qush bilan', () => {
    const s = lanes(), p = s.players[0], u = p.unit!, h = s.center(u.home); p.purse = 9000
    expect(s.command(0, { t: 'buy', id: 'y-sovut' })).toBe(true); expect(p.items).toEqual(['y-sovut'])
    const f = s.lanes!.forts.find(q => q.team === 0 && q.fort!.lane === 1)!; Object.assign(u, { x: f.x + 1.5, z: f.z + 1.5 }); expect(Math.hypot(u.x - h.x, u.z - h.z)).toBeGreaterThan(7)
    expect(s.canShop(p)).toBe(false); expect(s.command(0, { t: 'buy', id: 'y-sipar' })).toBe(false); expect(s.command(0, { t: 'drop', i: 0 })).toBe(false)
    const was = { x: u.x, z: u.z }; Object.assign(u, h); expect(s.command(0, { t: 'buy', id: 'y-kuryer' })).toBe(true); expect(s.command(0, { t: 'buy', id: 'y-kuryer' })).toBe(false); Object.assign(u, was)
    expect(s.command(0, { t: 'buy', id: 'y-sipar' })).toBe(true); expect(p.items).toEqual(['y-sovut']); expect(p.mail[0].t).toBeGreaterThan(1)
    const b = lanes(); b.apply(JSON.parse(JSON.stringify(s.snapshot(true)))); expect(b.players[0].stock.bird).toBe(1)
    for (let i = 0; i < 20 * 30; i++) { u.hp = u.max; s.step(1 / 30) } expect(p.items).toEqual(['y-sipar'])
  })
  it('hamma buyumning qismlari bor, yig‘ilgani qismlaridan qimmat, tavsiyalar mavjud', () => { const L = new Map(SHOPS.yol.items.map(i => [i.id, i])); expect(L.size).toBe(SHOPS.yol.items.length); for (const i of L.values()) for (const f of i.from) { expect(L.has(f), i.id).toBe(true); expect(fullPrice(L, i.id)).toBeGreaterThan(fullPrice(L, f)) } for (const c of starterCharacters()) for (const i of lanePlan(c)) expect(L.has(i), i).toBe(true) })
})
it('hamma o‘zbekcha matnning inglizchasi bor', () => {
  const dict = new Set(Object.keys(en)), miss = new Set<string>(), all = import.meta.glob(['../src/**/*.ts', '../src/**/*.vue', '!../src/lang.ts'], { query: '?raw', import: 'default', eager: true }) as Record<string, string>
  for (const f in all) til(all[f], f, dict, (s: string) => { if (/‘/.test(s) && !/^\[|#include|diffuseColor|vec3/.test(s) && s !== 'O‘zbekcha') miss.add(s) })
  expect(Object.keys(all).length).toBeGreaterThan(40); expect([...miss]).toEqual([])
})
it('ruschasi ham to‘liq, o‘rinbosarlari joyida', () => {
  const R = ru as Record<string, string>, holes = (s: string) => (s.match(/\{\d\}/g) ?? []).sort().join(); expect(Object.keys(en).filter(k => R[k] === undefined || (!R[k].trim() && k.trim() !== 'taga'))).toEqual([]); for (const k in R) { expect(k in en, k).toBe(true); expect(holes(R[k]), k).toBe(holes(k)) }
})
