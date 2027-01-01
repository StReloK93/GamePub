import { SHOPS } from '../src/domain/shops'
import { fortsOf } from '../src/domain/forts'
import { describe, expect, it } from 'vitest'
import { advise, ISTATS, itemMap } from '../src/domain/items'
import { traitOf } from '../src/domain/traits'
import { gameFrom, TEMPLATES } from '../src/domain/blocks'
import { starterAssets } from '../src/domain/assets'
import { starterCharacters } from '../src/domain/characters'
import { kitOf } from '../src/domain/kit'
import { launch, modesOf } from '../src/domain/launch'
import { emptyMap, neighbours } from '../src/domain/map'
import { boxCells, fillCells, lineCells } from '../src/domain/paint'
import { Sim } from '../src/domain/sim'

const A = starterAssets(), C = starterCharacters(), am = new Map(A.map(a => [a.id, a])), cm = new Map(C.map(c => [c.id, c]))
const game = (id: string, mode: 'hide' | 'seek' | 'towers' = 'hide') => launch(gameFrom(TEMPLATES.find(t => t.id === id)!, { assets: A, characters: C }), { mode, diff: 1, hero: '' })
const run = (s: Sim, sec: number) => { for (let i = 0; i < sec * 30 && !s.result; i++) { s.step(1 / 30); s.fx.length = 0 } return s }

it('la’nat: bittadan o‘tadi, vaqt tugaganda egasi chiqadi, qimirlamagan yutqazadi', () => {
  const G = game('curse'); expect(modesOf(gameFrom(TEMPLATES.find(t => t.id === 'curse')!, { assets: A, characters: C })).length).toBe(1)
  const s = new Sim(G, cm, am, { seed: 2 }), all = s.units.length; expect(s.units.filter(u => s.isSeeker(u)).length).toBe(1)
  for (let i = 0; i < 6000 && !s.result; i++) { s.step(1 / 30); s.fx.length = 0; expect(s.units.filter(u => s.isSeeker(u)).length).toBeLessThan(2) } expect(s.standing).toBeLessThan(all); expect(s.result).not.toBe(null)
  // Tegsa o‘tadi va eski egasi himoyada bo‘ladi
  const q = new Sim(G, cm, am, { seed: 2 }); q.hideT = 0; const h = q.units.find(u => q.isSeeker(u))!, u = q.hero!; Object.assign(h, { x: u.x, z: u.z, hold: 0 }); for (const o of q.units) if (o !== h && o !== u) o.safe = 9; q.step(1 / 60); expect(q.isSeeker(u)).toBe(true); expect(h.safe).toBeGreaterThan(2); expect(u.hold).toBeGreaterThan(1)
})
it('mash’al yonadi, quvlovchi chalasini o‘chiradi, qafasdagini do‘sti qutqaradi', () => {
  const s = new Sim(game('maze'), cm, am, { seed: 3 }), u = s.hero!, l = s.lamps[0]; expect(s.lamps.length).toBe(8); for (const q of s.units) if (q !== u) q.hold = 1e6
  Object.assign(u, s.center(l.near)); run(s, 5); expect(l.k).toBeGreaterThan(.4); expect(l.lit).toBe(false); const k = l.k; s.hideT = 0; const f = s.units.find(q => s.isSeeker(q))!; Object.assign(u, s.center(s.map.spawn)); Object.assign(f, s.center(l.near)); run(s, 3); expect(l.k).toBeLessThan(k); expect(l.k).toBeGreaterThanOrEqual(.24)
  Object.assign(f, s.center(s.map.start)); Object.assign(u, s.center(l.near)); run(s, 9); expect(l.lit).toBe(true)
  const b = s.units.find(q => s.isHider(q) && q !== u)!; b.caught = true; Object.assign(b, { x: u.x + .5, z: u.z }); run(s, 2); expect(b.caught).toBe(false)
  const n = new Sim(s.game, cm, am, { seed: 3 }); n.apply(JSON.parse(JSON.stringify(s.snapshot(true)))); expect(n.lamps[0].lit).toBe(true); expect(n.lit).toBe(s.lit)
})
it('hiylalar yashirinishda ishlaydi', () => { for (const c of C) for (const m of ['hide', 'seek'] as const) { const g = launch(gameFrom(TEMPLATES.find(t => t.id === 'maze')!, { assets: A, characters: C }), { mode: m, diff: 1, hero: c.id }), s = new Sim(g, cm, am, { seed: 1 }); s.hideT = 0; const cd = [0, 1, 2, 3].some(k => { s.players[0].input = { x: [1, -1, 0, 0][k], z: [0, 0, 1, -1][k] }; return s.command(0, { t: 'spin' }) }); expect(cd, c.id + m).toBe(true); expect(s.players[0].spinCd).toBeGreaterThan(5) } })
it('to‘lqinlar ro‘yxati haqiqatda keladiganiga mos', () => { const s = new Sim(game('td', 'towers'), cm, am, { seed: 5 }), w = s.wave(1), later = JSON.stringify(s.wave(3).map(q => [q.def.id, q.n])); s.waves[0].timer = 0; s.step(1 / 30); const f = (l: typeof w) => l.map(q => q.n).reduce((a, b) => a + b, 0); expect(f(w)).toBeGreaterThan(0); expect(JSON.stringify(s.wave(3).map(q => [q.def.id, q.n]))).toBe(later) })
it('minora nishoni', () => {
  const s = new Sim(game('td', 'towers'), cm, am, { seed: 5 }); s.gold = 1e4; const c = [...Array(s.map.w * s.map.h).keys()].find(i => s.canBuild(i) && neighbours(s.map, i).some(n => s.map.ground[n] === 1))!; s.build(c, am.get('t-arrow')!); const t = s.towers[0]
  expect(s.command(0, { t: 'aim', c, id: 'strong' })).toBe(true); expect(t.aim).toBe('strong')
})
it('chizish shakllari', () => {
  const m = emptyMap(10, 8), L = lineCells(m, 0, 57); expect(L[0]).toBe(0); expect(L).toContain(57); for (let i = 1; i < L.length; i++) expect(neighbours(m, L[i - 1])).toContain(L[i])
  expect(boxCells(m, 33, 11).length).toBe(9); for (let z = 0; z < 8; z++) m.ground[z * 10 + 4] = 2; expect(fillCells(m, 0, i => m.ground[i] === 0).length).toBe(32)
})
it('uch yo‘l: minoralar tartib bilan ochiladi, qo‘rg‘on qulasa o‘yin tugaydi, uyga qaytadi', () => {
  const s = new Sim(game('lanes'), cm, am, { seed: 2 }), L = s.lanes!, fort = (t: number, l: number, n: number) => L.forts.find(f => f.team === t && f.fort!.lane === l && f.fort!.tier === n && f.fort!.rax === undefined)!
  expect(L.forts.length).toBe(36); for (const f of L.forts) expect(L.open(f)).toBe(f.fort!.tier === 1); expect(L.open(L.cores[1])).toBe(false)
  run(s, 76); for (const t of [0, 1]) for (const l of [0, 1, 2]) expect(s.units.some(u => u.ai === 'lane' && u.team === t && u.lane === l)).toBe(true)
  const u = s.hero!, h = { x: u.x, z: u.z }; Object.assign(u, s.center(s.map.pit!)); u.x -= 4; for (const q of s.units) if (q.ai === 'wild') q.dead = 0; expect(s.command(0, { t: 'home' })).toBe(true); run(s, 3.2); expect(s.command(0, { t: 'home' })).toBe(false); expect(Math.hypot(u.x - h.x, u.z - h.z)).toBeLessThan(3)
  const n = new Sim(s.game, cm, am, { seed: 2 }); n.apply(JSON.parse(JSON.stringify(s.snapshot(true)))); expect(n.lanes!.forts.map(f => Math.round(f.hp))).toEqual(L.forts.map(f => Math.round(f.hp)))
  for (const k of [1, 2, 3]) { const f = fort(1, 1, k); expect(L.open(f)).toBe(true); f.hp = 0; f.dead = 0 } expect(L.open(L.cores[1])).toBe(false); for (const f of L.forts) if (f.team === 1 && f.fort!.tier === 4) { expect(L.open(f)).toBe(true); f.hp = 0; f.dead = 0 } expect(L.open(L.cores[1])).toBe(true); L.cores[1].hp = 0; L.cores[1].dead = 0; run(s, 1); expect(s.result).toBe('win')
})

describe('uch yo‘l: DotA qoidalari', () => {
  const mk = (hero = '') => new Sim(launch(gameFrom(TEMPLATES.find(t => t.id === 'lanes')!, { assets: A, characters: C }), { mode: 'one', diff: 1, hero }), cm, am, { seed: 4 })
  /** Qahramon yonida bitta raqib va bitta o‘z askari. */
  const pair = (s: Sim) => { const u = s.players[0].unit!, c = s.cellAt(u.x, u.z), put = (t: 0 | 1, d: number) => { const e = s.unit(cm.get('askar')!, c, 1, t, 'lane'); e.x = u.x + d; e.lane = 1; e.max = e.hp = 100; s.units.push(e); return e }; return { u, foe: put(1, .9), own: put(0, -.9) } }
  it('yig‘ma buyumlarning o‘z xususiyati bor va u ishlaydi', () => {
    for (const i of SHOPS.yol.items) if (i.from.length) expect(!!(i.act || i.prop), i.id).toBe(true)
    const s = mk('knight'), { u, foe } = pair(s), p = s.players[0], e = s.units.find(q => q.kit && q.team === 1)!, give = (...L: string[]) => { p.items = L; p.useCd = {}; s.lanes!.look(1) }, near = () => { Object.assign(e, { x: u.x + .8, z: u.z, hp: 5000, max: 5000, safe: 0 }); u.safe = 0 }
    near(); give('y-krit'); foe.dead = 2; s['blow'](u, e, u.dmg, 0); expect(e.hp).toBeLessThan(5000 - u.dmg * 1.1); expect(p.useCd.nishon).toBe(7); expect(u.kit!.dealt).toBeGreaterThan(0)
    near(); give('y-zahar'); s['blow'](u, e, u.dmg, 0); expect(e.thin).toBe(4); near(); give('y-olmas'); u.hp = 5; s.hurt(u, 900, 1, e); expect(u.dead).toBeLessThan(0); expect(u.hp).toBeGreaterThan(50)
    u.safe = 0; u.hp = u.max; give('y-zumrad'); s.castKit(e, 0, u); expect(u.hp).toBe(u.max); give('y-zirh'); near(); expect(s.command(0, { t: 'use', i: 0 })).toBe(true); s.hurt(u, 40, 1, e); expect(e.hp).toBeLessThan(5000)
    give('y-toj'); u.kit!.cd = [9, 9, 9, 9]; expect(s.command(0, { t: 'use', i: 0 })).toBe(true); expect(u.kit!.cd).toEqual([0, 0, 0, 0]); s.fx.length = 0; e.told = -1; e.stun = 0; e.kit!.cd = [0, 0, 0, 0]; e.kit!.lv = [1, 1, 1, 1]; e.kit!.mp = 999; s.castKit(e, kitOf(e.def).skills.findIndex(k => k.spell), u); expect(s.fx.some(f => f.type === 'cast' && f.id === e.id && f.team === 1)).toBe(true)
  })
  it('mahorat ochko bilan o‘rganiladi, mana sarflaydi, kuchlisi 6-darajada ochiladi', () => {
    const s = mk(), { u, foe } = pair(s), h = u.kit!; foe.hp = foe.max = 1e4; s.lanes!.look(1); expect(s.command(0, { t: 'cast', i: 1 })).toBe(false); expect(s.command(0, { t: 'learn', i: 3 })).toBe(false); expect(s.command(0, { t: 'learn', i: 0 })).toBe(true); expect(s.command(0, { t: 'learn', i: 0 })).toBe(false)
    const m = h.mp; expect(s.command(0, { t: 'cast', i: 0 })).toBe(true); expect(h.mp).toBeLessThan(m); expect(s.command(0, { t: 'cast', i: 0 })).toBe(false); s.study(u, 2200); expect(h.rank).toBeGreaterThanOrEqual(6); expect(s.command(0, { t: 'learn', i: 3 })).toBe(true)
  })
  it('hamma qahramonning har bir mahorati ishlaydi', { timeout: 30000 }, () => { for (const c of C) { const s = mk(c.id), { u, foe } = pair(s), K = kitOf(u.def).skills; if (u.def.id !== c.id) continue; s.study(u, 1e5); for (let i = 0; i < 4; i++) while (s.command(0, { t: 'learn', i })); foe.max = foe.hp = 1e5; s.lanes!.look(1); u.hp = u.max / 2; K.forEach((k, i) => { if (!k.spell) return; u.kit!.mp = 999; u.kit!.cd = [0, 0, 0, 0]; u.busy = 0; s.command(0, { t: 'cast', i }) || expect.fail(c.id + ' ' + k.name); run(s, .6) }) } })
  it('oxirgi zarba oltin beradi, o‘z askarini urib olish raqib tajribasini yarmiga kamaytiradi', () => {
    const s = mk(), { u, foe, own } = pair(s), p = s.players[0], g = p.purse, x = u.kit!.xp; s.hurt(foe, 999, 0, u); expect(p.purse).toBeGreaterThan(g); expect(u.kit!.xp).toBeGreaterThan(x); expect(u.kit!.hits).toBe(1)
    const e = s.units.find(q => q.kit && q.team === 1)!; const gain = (deny: boolean) => { own.dead = -1; own.hp = 1; Object.assign(e, { x: u.x + 2, z: u.z }); const b = e.kit!.xp + e.kit!.rank * 1e4; s.hurt(own, 50, deny ? 0 : 1, deny ? u : foe); return e.kit!.xp + e.kit!.rank * 1e4 - b }
    const full = gain(false), half = gain(true); expect(half).toBeCloseTo(full / 2, 3); expect(u.kit!.denies).toBe(1)
  })
  it('jamoa ko‘rmagan raqib ko‘rinmaydi, kazarma qulasa qo‘shin kuchayadi, pulga tirilsa bo‘ladi', () => {
    const s = mk(), L = s.lanes!, u = s.players[0].unit!, e = s.units.find(q => q.kit && q.team === 1)!; L.look(1); expect(s.shows(u, 0, e)).toBe(false); Object.assign(e, { x: u.x + 2, z: u.z }); L.look(1); expect(s.shows(u, 0, e)).toBe(true); e.buff.hide = 3; expect(s.shows(u, 0, e)).toBe(false)
    for (const f of L.forts) if (f.team === 1 && f.fort!.lane === 1 && f.fort!.rax !== undefined) { f.hp = 0; f.dead = 0 } run(s, L.timer + 4); expect(s.units.filter(q => q.ai === 'lane' && q.team === 0 && q.lane === 1 && q.dead < 0).every(q => q.super === 1)).toBe(true); expect(s.units.filter(q => q.ai === 'lane' && q.team === 0 && q.lane === 0).every(q => !q.super)).toBe(true)
    const p = s.players[0]; p.purse = 900; u.safe = 0; s.hurt(u, 1e5, 1, e, false); expect(u.dead).toBeGreaterThanOrEqual(0); expect(s.command(0, { t: 'rebuy' })).toBe(true); run(s, .2); expect(u.dead).toBeLessThan(0); expect(s.command(0, { t: 'glyph' })).toBe(true); expect(s.command(0, { t: 'glyph' })).toBe(false)
    u.kit!.soul = 50; u.safe = 0; s.hurt(u, 1e5, 1, e); expect(u.dead).toBeLessThan(0); expect(u.kit!.soul).toBe(0)
    const n = new Sim(s.game, cm, am, { seed: 4 }); n.apply(JSON.parse(JSON.stringify(s.snapshot(true)))); expect(n.players[0].unit!.kit!.lv).toEqual(u.kit!.lv)
  })
})

describe('hususiyat, mahorat va do‘kon har joyda o‘ziga xos', () => {
  const PIC = Object.keys(import.meta.glob("../src/assets/jihozlar/*.webp")).map(k => k.split("/").at(-1)!.slice(0, -5)), G = TEMPLATES.map(t => ({ t, g: gameFrom(t, { assets: A, characters: C }) }))
  /** Bo‘sh maydonda ikki jangchi. */
  const duel = (a: string, b: string) => { const { g } = G.find(q => q.t.id === 'arena')!, s = new Sim(g, cm, am, { seed: 3 }), u = s.players[0].unit!, at = s.cellAt(u.x, u.z), X = s.unit(cm.get(a)!, at, 1, 0, 'champ'), Y = s.unit(cm.get(b)!, at, 1, 1, 'hunt'); Y.x += .8; s.units.push(X, Y); X.max = X.hp = Y.max = Y.hp = 1000; X.dmg = Y.dmg = 20; return { s, X, Y } }
  it('personajlarning hususiyati takrorlanmaydi', () => { const L = C.map(traitOf); expect(new Set(L).size).toBe(C.length); expect(L).not.toContain('none') })
  it('har o‘yinning o‘z do‘koni bor, retseptlari to‘liq va rasmlari joyida', () => {
    const names = new Set<string>()
    for (const { t, g } of G.filter(q => q.t.shop)) { const L = itemMap(g); expect(g.items.length, t.id).toBeGreaterThan(12); for (const i of g.items) { for (const f of i.from) expect(L.has(f), i.id).toBe(true); expect(PIC, i.icon).toContain(i.icon); for (const k in i.stats) expect(k in ISTATS, k).toBe(true) } names.add(JSON.stringify(g.items.map(i => i.name))) }
    expect(names.size).toBe(G.filter(q => q.t.shop).length)
    // Tavsiya har do‘konda, har qahramonga ishlaydi
    for (const { g } of G.filter(q => q.t.shop)) for (const h of ['knight', 'archer']) expect(advise(itemMap(g), [], 5000, cm.get(h)!, '').buy).toBeTruthy()
  })
  it('hususiyatlar jangda ishlaydi', () => {
    { const { s, X, Y } = duel('archer', 'knight'); for (let i = 0; i < 4; i++) s.hurt(Y, 10, 0, X); expect(Y.hits).toBe(4); const h = Y.hp; s.hurt(Y, 10, 0, X); expect(Y.hp).toBeLessThan(h) }
    { const { s, X, Y } = duel('ronin', 'askar'); const d = () => { const h = Y.hp; s.hurt(Y, 10, 0, X); return h - Y.hp }, a = d(); d(); expect(d()).toBeGreaterThan(a) }
    { const { s, X, Y } = duel('knight', 'skeleton'); s.hurt(Y, 5000, 0, X); expect(Y.dead).toBeLessThan(0); Y.safe = 0; s.hurt(Y, 5000, 0, X); expect(Y.dead).toBeGreaterThanOrEqual(0) }
    { const { s, X, Y } = duel('knight', 'robot'); s.hurt(Y, 5000, 0, X); expect(Y.hp).toBeGreaterThan(800) }
    { const { s, X, Y } = duel('bori', 'askar'); X.hp = 500; s.hurt(Y, 40, 0, X); expect(X.hp).toBeGreaterThan(500) }
  })
  it('uch yo‘l kartasi: yon yo‘llar 90° buriladi, o‘rtadagisi to‘g‘ri, ikki tomon teng', () => {
    const m = G.find(q => q.t.id === 'lanes')!.g.map, at = (c: number) => [c % m.w, (c / m.w) | 0], [L, M, R] = m.lanes!.map(l => l.map(at)); expect([m.w, m.h, m.flat]).toEqual([104, 104, true])
    expect(L[0][0]).toBe(L[1][0] <= 13 ? L[0][0] : -1); expect(L[2][1]).toBeLessThan(14); expect(R[0][1]).toBeGreaterThan(90); expect(R[2][0]).toBeGreaterThan(90); for (const [x, z] of M) expect(Math.abs(x + z - 103)).toBeLessThanOrEqual(1)
    expect([...m.ground.keys()].filter(i => (m.ground[i] === 1) !== (m.ground[m.ground.length - 1 - i] === 1)).map(at).filter(([x, z]) => x !== z)).toEqual([]) // daryo o‘qidagi kechuvlar hisobga olinmaydi
  })
})

it('uch yo‘l: kazarmalar minora orqasida yonma-yon, surilgan bino o‘z joyida turadi, qo‘shinlar o‘rtada uchrashadi', () => {
  const g = game('lanes'), m = g.map, L = fortsOf(m), at = (c: number) => [c % m.w, (c / m.w) | 0], d = (a: number, b: number) => Math.hypot(at(a)[0] - at(b)[0], at(a)[1] - at(b)[1])
  for (const t of [0, 1]) for (const l of [0, 1, 2]) { const T = L.find(f => f.team === t && f.lane === l && f.tier === 3 && f.rax === undefined)!, [a, b] = L.filter(f => f.team === t && f.lane === l && f.rax !== undefined); expect(d(a.cell, b.cell)).toBeLessThan(6); expect(Math.max(d(a.cell, T.cell), d(b.cell, T.cell))).toBeLessThan(6) }
  const k = L.findIndex(f => f.rax === 0), c = m.spawn + 6; m.forts = L.map((f, i) => i === k ? { ...f, cell: c } : f); expect(fortsOf(m)[k].cell).toBe(c); delete m.forts
  const s = new Sim(g, cm, am, { seed: 2 }), T1 = (t: number) => s.lanes!.forts.find(f => f.team === t && f.fort!.lane === 1 && f.fort!.tier === 1)!; let met = false
  for (let i = 0; i < 3000 && !met; i++) { s.step(1 / 30); s.fx.length = 0; const u = s.units.find(u => u.ai === 'lane' && u.lane === 1 && u.prey?.ai === 'lane'); if (u) { met = true; const a = Math.hypot(u.x - T1(0).x, u.z - T1(0).z), b = Math.hypot(u.x - T1(1).x, u.z - T1(1).z); expect(Math.abs(a - b)).toBeLessThan(5) } }
  expect(met).toBe(true)
})
