import { describe, expect, it } from 'vitest'
import { starterAssets } from '../src/domain/assets'
import { block, gameFrom, problems, TEMPLATES } from '../src/domain/blocks'
import { starterCharacters } from '../src/domain/characters'
import { advise } from '../src/domain/items'
import { launch, modesOf, type ModeId } from '../src/domain/launch'
import { generateMap, PLANS, THEMES } from '../src/domain/levels'
import { field, gatesOf, GRASS, neighbours, route } from '../src/domain/map'
import { Sim } from '../src/domain/sim'
const A = starterAssets(), C = starterCharacters(), am = new Map(A.map(a => [a.id, a])), cm = new Map(C.map(c => [c.id, c])), LIB = { assets: A, characters: C }
const game = (id: string, mode?: ModeId, diff = 1) => { const g = gameFrom(TEMPLATES.find(t => t.id === id)!, LIB); return mode ? launch(g, { mode, diff, hero: '' }) : g }
/** Oddiy o‘yinchi: yo‘lga yaqin joyga minora quradi, pul ortsa kuchaytiradi. */
function bot(s: Sim) {
  const f = route(s.map).field, spots = [...f.keys()].filter(c => s.canBuild(c)).map(c => ({ c, k: [...f.keys()].filter(q => f[q] >= 0 && Math.hypot(q % s.map.w - c % s.map.w, ((q / s.map.w) | 0) - ((c / s.map.w) | 0)) < 3).length })).sort((a, b) => b.k - a.k)
  if (s.towers.length < 9) { const d = s.towerSet[s.towers.length % s.towerSet.length]; if (spots[0]) s.build(spots[0].c, d) } else for (const t of s.towers) s.upgrade(t)
}
const run = (s: Sim, each?: (s: Sim) => void, max = 900) => { let i = 0; while (!s.result && s.time < max) { s.step(1 / 30); s.fx.length = 0; if (i++ % 30 === 0) each?.(s) } return s }

describe('o‘yin qoidalari', () => {
  it('hamma tayyor asosda kamchilik yo‘q', () => { for (const t of TEMPLATES) { const g = gameFrom(t, LIB); expect(problems(g)).toEqual([]); for (const m of modesOf(g)) for (const diff of [0, 1, 2, 3]) expect(problems(launch(g, { mode: m.id, diff, hero: '' })), t.id + m.id).toEqual([]) } })
  it('avto xaritalarda baza yo‘li doim ochiq', () => { for (const t of THEMES) for (let seed = 0; seed < 60; seed++) for (const path of [true, false]) expect(route(generateMap({ w: 8 + seed % 20, h: 8 + seed % 13, theme: t.id, path, seed }, A)).ok, `${t.id} ${seed} ${path}`).toBe(true) })
  it('labirint va zindonda hamma joyga boriladi, boshi berk yo‘lak yo‘q', () => { for (const plan of ['maze', 'zindon'] as const) for (let seed = 0; seed < 60; seed++) { const [w, h] = PLANS.find(p => p.id === plan)!.size, m = generateMap({ w, h, theme: 'stone', plan, seed }, A), f = field(m, m.spawn, false), open = [...f.keys()].filter(i => !m.items[i]); expect(open.filter(i => f[i] < 0), plan + seed).toEqual([]); expect(open.filter(i => neighbours(m, i).filter(q => !m.items[q]).length < 2), plan + seed).toEqual([]); expect(f[m.start], plan + seed).toBeGreaterThan(20) } })
  it('TD: himoyasiz baza qulaydi, minora qursa yutadi', { timeout: 30000 }, () => {
    const g = game('td'), own = new Map(g.characters.map(c => [c.id, c])), a = run(new Sim(g, own, am)), b = run(new Sim(game('td'), own, am), bot)
    console.log('td bo‘sh', a.result, a.time | 0, 'bot', b.result, b.time | 0, 'baza', b.baseHp, 'oltin', b.gold)
    expect(a.result).toBe('lose'); expect(b.result).toBe('win')
  })
  /** Qochib uradigan o‘yinchi: dushmandan eng uzoq yo‘nalishni tanlaydi, xazina bo‘lsa unga yuradi. */
  const kite = (s: Sim) => { const h = s.hero!, I = s.players[0].input, g = s.gems.filter(x => !x.taken).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0]; const way = g ? field(s.map, s.cellAt(g.x, g.z), false) : null; let best = -1e9; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283, x = h.x + Math.sin(a) * 1.4, z = h.z + Math.cos(a) * 1.4, c = s.cellAt(x, z); if (c < 0 || s.map.ground[c] === 2 || s.map.items[c]) continue; let v = -Math.hypot(x - s.map.w / 2, z - s.map.h / 2) * .15 - (way ? (way[c] < 0 ? 99 : way[c]) * .8 : 0); for (const e of s.units) if (e.team && e.dead < 0) v -= 1 / Math.max(.2, Math.hypot(e.x - x, e.z - z)); if (v > best) { best = v; I.x = Math.sin(a); I.z = Math.cos(a) } } }
  it('qahramon o‘yinlari: tek turgan yutqazadi, harakatlangan yutishi mumkin', { timeout: 60000 }, () => {
    for (const id of ['arena', 'treasure', 'crypt']) {
      const still = [1, 2, 3].map(seed => run(new Sim(game(id), cm, am, { seed })).result), live = [1, 2, 3, 4, 5].map(seed => { const s = new Sim(id !== 'arena' ? game(id, 'one', 0) : game(id), cm, am, { seed }); while (!s.result && s.time < 900) { s.step(1 / 30); s.fx.length = 0; if (((s.time * 30) | 0) % 5 === 0) { kite(s); const h = s.hero!; if (s.players[0].offer.length) s.command(0, { t: 'pick', i: 0 }); if (s.has.shop) { const b = advise(s.lib, s.players[0].items, s.cash(s.players[0]), h.def).buy; if (b) s.command(0, { t: 'buy', id: b }) } if (h.hp < h.max * .4) s.command(0, { t: 'sip' }); if (s.units.filter(e => e.team && e.dead < 0 && Math.hypot(e.x - h.x, e.z - h.z) < 2).length > 1) s.command(0, { t: 'spin' }) } } return s.kills + ' kuch' + s.players[0].rank + ' ' + s.result + ' ' + (s.time | 0) + 's ' + Math.round(s.hero!.hp) + ' ' + s.taken + '/' + s.gems.length })
      console.log(id, still, live); expect(still).not.toContain('win'); expect(live.filter(r => r.includes('win')), id + ': ' + live.join(' | ')).not.toEqual([])
    }
  })
  it('300 personaj hisobi bir kadrga bemalol sig‘adi', () => { const s = new Sim(game('td'), cm, am, { stress: 300 }); s.step(1 / 60); const t = performance.now(); for (let i = 0; i < 200; i++) { s.step(1 / 60); s.fx.length = 0 } const ms = (performance.now() - t) / 200; console.log('300 personaj:', ms.toFixed(2), 'ms'); expect(ms).toBeLessThan(4) })
  it('qahramon janglari tugaydi va natija beradi', () => {
    for (const id of ['arena', 'treasure', 'td']) {
      const s = run(new Sim(game(id, id === 'td' ? 'both' : undefined), cm, am), q => { if (id === 'td') bot(q); const g = q.gems.find(x => !x.taken), t = (q.time * .6) | 0; const h = q.hero!, I = q.players[0].input; if (g) { I.x = g.x - h.x; I.z = g.z - h.z } else { I.x = [1, 0, -1, 0][t % 4]; I.z = [0, 1, 0, -1][t % 4] } })
      console.log(id, s.result, s.time | 0, 'yengildi', s.kills, 'xazina', s.taken, 'jon', s.hero?.hp); expect(s.result).not.toBeNull()
    }
  })
  const play = (id: string, seed: number, each?: (s: Sim) => void, max = 600) => { const s = new Sim(game(id), cm, am, { seed }); while (!s.result && s.time < max) { s.step(1 / 30); s.fx.length = 0; if (((s.time * 30) | 0) % 5 === 0) each?.(s) } return s }
  /** O‘t ichiga kirib o‘tiradi, qidiruvchi yaqin kelsa boshqa o‘tga qochadi. */
  const sneak = () => { let g = -1; return (s: Sim) => { const u = s.hero!, I = s.players[0].input, c = s.cellAt(u.x, u.z), f = field(s.map, c, false), k = s.units.find(q => s.isSeeker(q))!, near = Math.hypot(k.x - u.x, k.z - u.z) < 2.4 && s.hideT <= 0
    if (g < 0 || (near && f[g] < 3)) g = [...f.keys()].filter(i => s.map.ground[i] === GRASS && f[i] >= (g < 0 ? 0 : 5) && f[i] < 14).sort((a, b) => Math.hypot(b % s.map.w - k.x, (b / s.map.w | 0) - k.z) - Math.hypot(a % s.map.w - k.x, (a / s.map.w | 0) - k.z))[0] ?? c
    I.x = I.z = 0; const t = field(s.map, g, false), n = c === g ? c : neighbours(s.map, c).filter(q => t[q] >= 0).sort((a, b) => t[a] - t[b])[0], p = s.center(n), l = Math.hypot(p.x - u.x, p.z - u.z); if (l > .1) { I.x = (p.x - u.x) / l; I.z = (p.z - u.z) / l } } }
  it('yashinmachoq: ochiqda turgan topiladi, o‘tga kirgan yashirinib qoladi', () => {
    const still = [1, 2, 3, 4, 5, 6].map(x => play('hide', x)), grass = [1, 2, 3, 4, 5, 6].map(x => play('hide', x, sneak()))
    console.log('yashirin', still.map(s => `${s.result}${s.time | 0}/${s.hidden}`), grass.map(s => `${s.result}${s.time | 0}/${s.hidden}`)); expect(grass.filter(s => s.result === 'win').length).toBeGreaterThan(still.filter(s => s.result === 'win').length)
  })
  it('qidiruvchi: botlarni topib yutish mumkin', () => { const r = [1, 2, 3, 4].map(x => play('city', x, s => { const u = s.hero!; const t = s.units.filter(h => s.isHider(h) && !h.caught).sort((a, b) => Math.hypot(a.x - u.x, a.z - u.z) - Math.hypot(b.x - u.x, b.z - u.z))[0], I = s.players[0].input; I.x = I.z = 0; if (!t) return; const c = s.cellAt(u.x, u.z), f = field(s.map, s.cellAt(t.x, t.z), false), n = neighbours(s.map, c).filter(q => f[q] >= 0).sort((a, b) => f[a] - f[b])[0], p = f[c] <= 1 ? t : s.center(n); I.x = p.x - u.x; I.z = p.z - u.z; const l = Math.hypot(I.x, I.z); I.x /= l; I.z /= l })); console.log('qidiruv', r.map(s => `${s.result}${s.time | 0}`)); expect(r.some(s => s.result === 'win')).toBe(true) })
  it('jamoa jangi tugaydi', () => { const r = [1, 2, 3, 4].map(x => play('team', x)); console.log('jamoa', r.map(s => `${s.result}${s.time | 0} ${s.score}`)); expect(r.every(s => s.result)).toBe(true) })
  it('survival: yig‘adi, yasaydi, ovqatlanadi; hech narsa qilmagan o‘ladi', () => {
    const live = [1, 2, 3].map(x => { const got = { wall: 0, fire: 0, up: 0, eat: 0 }; const s = play('survival', x, s => {
      const u = s.hero!, P = s.players[0], I = P.input; I.x = I.z = 0; if (P.food < 60 && s.command(0, { t: 'eat' })) got.eat++; if (s.day < 1 && u.hp > 60 && got.fire < 1 && s.command(0, { t: 'make', k: 'fire' })) got.fire++; if (s.command(0, { t: 'weapon' })) got.up++; if (P.bag.wood > 14 && s.command(0, { t: 'make', k: 'wall' })) got.wall++
      if (s.enemies && u.hp < 60) { kite(s); return } if (u.act === 'work') return
      const want = P.bag.food < 4 ? 'berry' : P.bag.stone < 8 ? 'rock' : 'oak', c = s.cellAt(u.x, u.z), f = field(s.map, c, false), g = [...f.keys()].filter(i => f[i] >= 0 && neighbours(s.map, i).some(q => s.map.items[q] === want)).sort((a, b) => f[a] - f[b])[0]; if (g === undefined || g === c) return
      const t = field(s.map, g, false, s.blocked), n = neighbours(s.map, c).filter(q => t[q] >= 0).sort((a, b) => t[a] - t[b])[0]; if (n === undefined) return; const p = s.center(n); I.x = (p.x - u.x) * 2; I.z = (p.z - u.z) * 2 }); return { s, got } })
    const idle = play('survival', 1); console.log('survival', live.map(l => `${l.s.result}${l.s.time | 0} kun` + l.s.days + ' ' + JSON.stringify(l.got)), 'bekor:', idle.result, idle.time | 0)
    expect(live.some(l => l.got.eat && l.got.up)).toBe(true); expect(idle.result).toBe('lose')
  })
  it('zirh jismoniy, himoya sehrli zarbani kamaytiradi; muz sekinlashtiradi', () => {
    const s = new Sim(game('arena'), cm, am), u = s.hero!, hit = (magic: boolean) => { u.hp = u.max; u.safe = 0; s.hurt(u, 100, 1, null, false, 0, magic); return u.max - u.hp }; expect(hit(false)).toBeCloseTo(70); expect(hit(true)).toBeCloseTo(90)
  })
  it('bino buzadigan dushman minorani vayron qiladi, tuzatilsa yana otadi', () => {
    const g = game('td', 'towers'), s = new Sim(g, cm, am), f = route(s.map).field, c = [...f.keys()].find(i => s.canBuild(i) && neighbours(s.map, i).some(n => f[n] > 20))!; s.gold = 1e4; s.build(c, am.get('t-cannon')!); const t = s.towers[0]; for (const w of g.blocks) if (w.type === 'waves') s.waves[0].timer = 0
    s.hard = { hp: 1e4, dmg: 1 }; g.blocks.find(b => b.type === 'waves')!.p.chars = ['orc']; const q = new Sim(g, cm, am); q.hard = { hp: 1e4, dmg: 1 }; q.gold = 1e4; q.build(c, am.get('t-cannon')!); q.waves[0].timer = 0; run(q, undefined, 70); expect(q.towers[0].hp).toBe(0); expect(q.upgradeCost(q.towers[0])).toBe(-1); expect(q.command(0, { t: 'fix', c })).toBe(true); expect(q.towers[0].hp).toBe(q.towers[0].max); expect(t.max).toBe(200)
  })
  it('chizilgan kartalar: hamma darvoza va baza ochiq, yopiq joy bo‘sh ko‘rinmaydi', () => { for (const p of PLANS) for (const t of THEMES) for (let seed = 1; seed < 9; seed++) { const m = generateMap({ w: p.size[0], h: p.size[1], theme: t.id, plan: p.id, seed }, A), f = field(m, m.spawn, false), id = p.id + t.id + seed; for (const c of [m.base, ...gatesOf(m)]) expect(f[c], id).toBeGreaterThanOrEqual(0)
    // Ochiq katakka tegib turgan yopiq katak doim to‘siq bilan (yoki suv, jar) ko‘rinadi
    let bare = 0; for (let i = 0; i < m.w * m.h; i++) if (f[i] < 0 && !m.items[i] && m.ground[i] !== 2 && neighbours(m, i).some(n => f[n] >= 0 && Math.abs(m.level[n] - m.level[i]) < 2)) bare++; expect(bare, id).toBe(0) } })
  it('devor dushmanni to‘xtatadi va buziladi', () => { const g = game('arena'); const s = new Sim(g, cm, am), u = s.hero!; s.builds = neighbours(s.map, s.cellAt(u.x, u.z)).map(cell => ({ cell, kind: 'wall' as const, hp: 30, max: 30 })); for (const b of s.builds) s.blocked[b.cell] = 1; let n = 9; for (let i = 0; i < 1500 && !s.result; i++) { s.step(1 / 30); s.fx.length = 0; n = Math.min(n, s.builds.length) } expect(n).toBeLessThan(4) })
  it('tarmoq: mehmon nusxasi xona egasinikiga mos', () => {
    for (const id of ['gates', 'hide', 'survival', 'team']) {
      const seats = [{ name: 'A' }, { name: 'B', side: 1 as const, char: 'cat' }], h = new Sim(game(id, id === 'gates' ? 'both' : undefined), cm, am, { seed: 3, seats }), g = new Sim(JSON.parse(JSON.stringify(h.game)), cm, am, { seed: 9, seats }); let size = 0
      for (let i = 0; i < 900; i++) { h.players[1].input = { x: Math.sin(i / 40), z: Math.cos(i / 40) }; h.step(1 / 30); if (i % 3 === 0) { const m = JSON.stringify(h.snapshot(i % 60 === 0)); size = Math.max(size, m.length); g.apply(JSON.parse(m)) } g.glide(1 / 30) }
      g.apply(JSON.parse(JSON.stringify(h.snapshot(true)))); for (let i = 0; i < 30; i++) g.glide(1 / 60)
      expect(g.units.length).toBe(h.units.length); expect(g.map.items).toEqual(h.map.items); expect(g.gold).toBe(h.gold); expect(g.players[1].unit?.id).toBe(h.players[1].unit?.id); for (const u of h.units) { const q = g.units.find(x => x.id === u.id)!; expect(Math.hypot(q.x - u.x, q.z - u.z)).toBeLessThan(.1) } console.log(id, 'eng katta xabar', size, 'bayt')
    }
  })
  it('bloklar mustaqil: minora blokisiz, vaqtga ham ishlaydi', () => { const g = game('arena'); g.blocks = [block('hero'), block('win', { when: 'time', n: 10 })]; expect(run(new Sim(g, cm, am)).result).toBe('win') })
  it('yo‘l uzilsa ogohlantiradi', () => { const g = game('td'); for (let i = 0; i < g.map.w * g.map.h; i++) if (i % g.map.w === 6) g.map.ground[i] = 2; expect(problems(g).some(p => p.fix === 'map')).toBe(true) })
})
