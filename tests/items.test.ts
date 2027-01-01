import { describe, expect, it } from 'vitest'
import { gameFrom, TEMPLATES } from '../src/domain/blocks'
import { starterAssets } from '../src/domain/assets'
import { starterCharacters } from '../src/domain/characters'
import { advise, canBuy, fullPrice, ITEMS, quote, SKILLS, tier, total, type SkillId } from '../src/domain/items'
import { Sim } from '../src/domain/sim'
const L = new Map(ITEMS.map(i => [i.id, i])), LIB = { assets: starterAssets(), characters: starterCharacters() }
const arena = (skill?: SkillId, id = 'arena') => { const g = gameFrom(TEMPLATES.find(t => t.id === id)!, LIB); g.characters.find(c => c.id === 'knight')!.skill = skill; return new Sim(g, new Map(g.characters.map(c => [c.id, c])), new Map(g.assets.map(a => [a.id, a])), { seed: 4 }) }
const go = (s: Sim, t: number) => { for (let i = 0; i < t * 30; i++) s.step(1 / 30) }
describe('buyumlar', () => {
  it('ro‘yxat to‘g‘ri: qismlari bor, bosqichlari 0, 1, 2', () => { for (const i of ITEMS) { for (const f of i.from) expect(L.has(f), i.id).toBe(true); expect(fullPrice(L, i.id)).toBeGreaterThanOrEqual(i.price) } expect([...new Set(ITEMS.map(i => tier(L, i.id)))].sort()).toEqual([0, 1, 2]) })
  it('bor qismlar narxdan ayiriladi, to‘la sumkada ham birlashadi', () => {
    expect(quote(L, [], 'keskir').pay).toBe(fullPrice(L, 'keskir')); expect(quote(L, ['tigh', 'pat'], 'keskir')).toEqual({ pay: L.get('keskir')!.price, use: [0, 1] })
    expect(quote(L, ['keskir', 'tigh'], 'ajal').use).toEqual([0, 1]); const full = ['tigh', 'pat', 'muz', 'muz', 'muz', 'muz']; expect(canBuy(L, full, 'muz', 999)).toBe('full'); expect(canBuy(L, full, 'keskir', 999)).toBe(''); expect(canBuy(L, [], 'keskir', 10)).toBe('gold')
  })
  it('o‘ziga qaytadigan retsept osilib qolmaydi', () => { const X = new Map([['a', { ...ITEMS[0], id: 'a', from: ['b'] }], ['b', { ...ITEMS[0], id: 'b', from: ['a'] }]]); expect(tier(X, 'a')).toBeLessThan(9); expect(fullPrice(X, 'a')).toBeGreaterThan(0); quote(X, [], 'a') })
  it('tavsiya doim sotib olsa bo‘ladigan narsa', () => { const k = LIB.characters.find(c => c.id === 'knight')!; for (const gold of [0, 80, 100, 300, 2000]) for (const bag of [[], ['tigh'], ['tigh', 'qadah', 'yoqut'], ['ajal', 'titan', 'muz', 'muz', 'muz', 'muz']]) { const a = advise(L, bag, gold, k); if (a.buy) expect(canBuy(L, bag, a.buy, gold)).toBe('') } })
  it('olish, birlashtirish va sotish: xususiyat qo‘shiladi va qaytadi', () => {
    const s = arena(), p = s.players[0], u = p.unit!, hp = u.max, d = u.dmg; p.purse = 1000; expect(s.command(0, { t: 'buy', id: 'yoqut' })).toBe(true); expect(u.max).toBe(hp + 45); expect(s.command(0, { t: 'buy', id: 'titan' })).toBe(true); expect(p.items).toEqual(['titan']); expect(u.max).toBe(hp + 110)
    s.command(0, { t: 'buy', id: 'keskir' }); expect(u.dmg).toBeCloseTo(d * 1.22); expect(p.st).toEqual(total(L, ['titan', 'keskir'])); s.command(0, { t: 'drop', i: 0 }); expect(u.max).toBe(hp); expect(u.hp).toBeLessThanOrEqual(hp)
  })
  it('chaqmoq, kuydirish, tikan va jon so‘rish ishlaydi', () => {
    const s = arena(), p = s.players[0], u = p.unit!; go(s, 6); const foe = s.units.filter(e => e.team === 1); expect(foe.length).toBeGreaterThan(2); foe.forEach((e, i) => { e.x = u.x + 1 + i * .4; e.z = u.z; e.hp = e.max = 1e4 }); p.items = ['yashin', 'ajdar', 'qonxor', 'olov', 'yashin']; p.st = total(L, p.items); u.hp = 20; s.fx.length = 0
    for (let i = 0; i < 12; i++) s.hurt(foe[0], 20, 0, u, false, 3); expect(foe[0].burnT).toBeGreaterThan(0); expect(u.hp).toBeGreaterThan(20); expect(s.fx.some(f => f.type === 'bolt')).toBe(true); const was = foe[1].hp; s.hurt(u, 20, 1, foe[1]); expect(foe[1].hp).toBeLessThan(was)
  })
  it('hamma mahorat dushmanga yoki o‘ziga ta’sir qiladi', () => { for (const id of (Object.keys(SKILLS) as SkillId[]).filter(k => !['blink', 'hide', 'mute'].includes(k))) { const s = arena(id), u = s.hero!; go(s, 6); s.units.filter(e => e.team === 1).forEach((e, i) => { e.x = u.x + .8 + i * .1; e.z = u.z + .5; e.hp = e.max = 1e4 }); u.hp = 30; const hp = () => s.units.filter(e => e.team === 1).reduce((a, e) => a + e.hp, 0), was = hp(); expect(s.command(0, { t: 'spin' }), id).toBe(true); expect(s.command(0, { t: 'spin' })).toBe(false); const me = u.hp; if (id === 'heal') expect(me).toBeGreaterThan(30); else { go(s, 1.6); expect(hp(), id).toBeLessThan(was - 20) } } })
  it('tarmoqda buyum, topshiriq va hamyon ham boradi', () => { const a = arena(), b = arena(); a.players[0].purse = 900; a.command(0, { t: 'buy', id: 'keskir' }); a.players[0].quest = { id: 'crit', n: 6, got: 2, t: 20, pay: 40 }; go(a, 5); b.apply(JSON.parse(JSON.stringify(a.snapshot(true)))); expect(b.players[0].items).toEqual(['keskir']); expect(b.cash(b.players[0])).toBe(Math.floor(a.cash(a.players[0]))); expect(b.players[0].st).toEqual(a.players[0].st); expect(b.players[0].quest?.id).toBe('crit'); expect(b.forecast.map(f => [f.def.id, f.n])).toEqual(a.forecast.map(f => [f.def.id, f.n])) })
})
