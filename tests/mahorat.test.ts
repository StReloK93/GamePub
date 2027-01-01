import { expect, it } from 'vitest'
import { starterAssets } from '../src/domain/assets'
import { gameFrom, LIGHT, SHADE, TEMPLATES } from '../src/domain/blocks'
import { starterCharacters } from '../src/domain/characters'
import { itemMap, shopTabs } from '../src/domain/items'
import { isHero } from '../src/domain/kit'
import { KITS, OWN_ITEMS } from '../src/domain/kits'
import { launch } from '../src/domain/launch'
import { ownItems } from '../src/domain/shops'
import { Sim } from '../src/domain/sim'
import { aimed } from '../src/domain/spells'

const A = starterAssets(), C = starterCharacters(), am = new Map(A.map(a => [a.id, a])), cm = new Map(C.map(c => [c.id, c])), H = Object.keys(KITS)
const mk = (hero: string, seed = 4) => new Sim(launch(gameFrom(TEMPLATES.find(t => t.id === 'lanes')!, { assets: A, characters: C }), { mode: 'one', diff: 1, hero }), cm, am, { seed })
it('har qahramon personajlar orasida bor, mahoratlar birorta qahramonda takrorlanmaydi', () => {
  for (const h of H) expect(isHero(cm.get(h)!), h).toBe(true); expect([...LIGHT, ...SHADE].sort()).toEqual([...H].sort())
  const S = H.flatMap(h => KITS[h].skills); expect(S.length).toBe(H.length * 4)
  for (const f of [(k: typeof S[0]) => k.name, (k: typeof S[0]) => k.icon, (k: typeof S[0]) => k.pass ?? JSON.stringify({ ...k.spell, el: 0 })]) { const L = S.map(f); expect(L.filter((x, i) => L.indexOf(x) !== i)).toEqual([]) }
})
it('o‘yin boshida bitta mahorat qahramonni yiqitmaydi', { timeout: 60000 }, () => {
  const worst: string[] = []
  for (const h of H) for (let i = 0; i < 4; i++) { const k = KITS[h].skills[i]; if (!k.spell || i === 3) continue
    const s = mk(h), u = s.players[0].unit!, e = s.units.find(q => q.kit && q.team === 1)!; for (const q of s.units) if (q !== u && q !== e && !q.fort) { q.dead = 2; q.hp = 0 }
    u.kit!.lv[i] = 1; u.kit!.mp = 999; Object.assign(e, { x: u.x + Math.min(2, aimed(k.spell).R || 1), z: u.z, safe: 0, hp: e.max, stun: 8, player: e.player }); u.safe = 9; s.lanes!.look(1)
    const top = e.max; s.castKit(u, i, e); u.cd = 99; for (let t = 0; t < 60; t++) { u.busy = 9; e.stun = 9; s.step(1 / 30); s.fx.length = 0; e.hp = Math.min(e.hp, top) } if (e.hp < top * .5) worst.push(`${h} ${k.name} ${Math.round((1 - e.hp / top) * 100)}%`) }
  expect(worst).toEqual([])
})
it('qahramonning o‘z buyumi faqat unga sotiladi va mahoratini kengaytiradi', () => {
  expect(OWN_ITEMS.length).toBe(H.length * 2); const s = mk('knight'), L = s.lib, [a] = ownItems('knight'), [b] = ownItems('lich'), p = s.players[0]; p.purse = 1e5; expect(L.has(a.id) && L.has(b.id)).toBe(true)
  for (const h of H) for (const i of ownItems(h)) { for (const f of i.from) expect(L.has(f), f).toBe(true); expect(i.own!.text.length).toBeGreaterThan(24) }
  expect(s.command(0, { t: 'buy', id: b.id })).toBe(false); expect(s.command(0, { t: 'buy', id: a.id })).toBe(true); expect(p.items).toContain(a.id)
  for (const t of shopTabs(L, 'knight')) expect([...L.values()].filter(i => (!i.hero || i.hero === 'knight') && (i.group ?? '') === t.id).length, t.id).toBeLessThanOrEqual(12)
  expect(itemMap(s.game).has(a.id)).toBe(false)
})
it('yangi buyumlar ishlaydi', () => {
  const s = mk('viking'), u = s.players[0].unit!, p = s.players[0], give = (...L: string[]) => { p.items = L; p.useCd = {}; s.lanes!.look(1) }; for (const [id, f] of [['y-turtki', () => u.dash > 0], ['y-boron', () => u.safe > 1], ['y-totem', () => s.units.filter(q => q.life > 0).length > 0]] as const) { give(id); u.stun = 0; expect(s.command(0, { t: 'use', i: 0 }), id).toBe(true); s.step(1 / 30); expect(f(), id).toBe(true); s.step(.3); u.stun = 0; u.dash = 0 }
  for (const id of ['y-ilgak', 'y-dol']) { give(id); const e = s.units.find(q => q.kit && q.team === 1)!; Object.assign(e, { x: u.x + 2, z: u.z, safe: 0, dead: -1 }); u.stun = 0; s.lanes!.look(1); expect(s.command(0, { t: 'use', i: 0 }), id).toBe(true) }
})
