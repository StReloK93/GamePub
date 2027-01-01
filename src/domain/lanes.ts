import { starterAssets } from './assets'
import { isRanged } from './characters'
import { kitOf, newHero, nextLearn, RUNES, TEMPOS, type RuneId, type Tempo } from './kit'
import { awayStep, CORE, fortsOf, headStart, walkWay } from './forts'
import { field, neighbours, PATH, walkable } from './map'
import { type Sim, type Unit } from './sim'
import type { AssetDef, Block, CharacterDef } from './types'

/** Bino: minora (tier 1–3 yo‘lda, 4 yurak oldida), kazarma (rax: 0 piyoda, 1 kamonchi) yoki yurak (tier 5). lane: 0..2, qo‘rg‘on ichida −1. */
export interface Fort { lane: number; tier: number; cell: number; def: AssetDef; range: number; rax?: 0 | 1 }
interface Camp { cell: number; ids: number[]; size: number; boss: boolean }
const num = (b: Block, k: string) => Number(b.p[k])
/** Qo‘shin yurish tezligi: katta xaritada tezroq */ const TROOPSPEED = (m: { w: number; h: number }) => Math.max(m.w, m.h) > 80 ? 2.35 : 1.85
/** Nishon chetigacha bo‘lgan masofa uchun: minora odamdan yo‘g‘on. */
export const girth = (u: Unit) => u.fort ? u.fort.tier === CORE ? 1.35 : .8 : u.kind === 2 && u.ai === 'lane' ? .25 : 0
/** Minora va yurak raqamlari: [jon, zarba]. */
const TOWER = [[1500, 38], [1900, 46], [2200, 54], [2200, 60]], RAX = [1700, 1300]
/** Qo‘shin: [jon, zarba, tajriba, oltin] – piyoda, kamonchi, arava. */
const TROOP = [[110, 7, 62, 42], [66, 10, 41, 46], [150, 17, 88, 74]]
/** O‘rmon uyalari kichigidan qadimgisigacha: [nechta, jon, zarba, tajriba, oltin]. */
const WILD = [[3, 60, 5, 26, 19], [2, 130, 10, 48, 42], [2, 230, 17, 88, 65], [2, 460, 30, 170, 125]]
/** Ko‘rish masofasi: qahramon, qo‘shin, bino. */
const SEE = { hero: 7.6, troop: 5.2, fort: 7 }

/**
 * Uch yo‘l jangi: ikki qo‘rg‘on, yo‘llar bo‘ylab yuradigan qo‘shinlar, minoralar va kazarmalar, bot qahramonlar, o‘rmon uyalari va jamoa ko‘rishi.
 * Bino ham jangchi (Unit) bo‘lib yuradi, shuning uchun zarba, o‘q, mahorat va jon chizig‘i hammasiga bir xil ishlaydi.
 */
export class Lanes {
  routes: number[][]; cores: Unit[] = []; forts: Unit[] = []; n = 0; timer: number; /** Tayyorgarlik: shuncha soniyadan keyin birinchi qo‘shin chiqadi */ readonly ready: number; readonly T: Tempo
  /** Qo‘rg‘on qalqoni: qolgan vaqti va qayta tayyor bo‘lishi. mega: 6 kazarmasi qulagan raqib */ glyph: [number, number] = [0, 0]; glyphCd: [number, number] = [0, 0]; mega: [number, number] = [0, 0]
  /** Har jamoa ko‘rib turgan kataklar */ sight: [Uint8Array, Uint8Array]; cart: AssetDef
  /** Bot oxirgi yarim soniyada siljidimi: burchakka tiralib qolsa, katakma-katak yuradi */ private trail = new Map<number, { x: number; z: number; t: number; slow: number }>()
  /** Qo‘yilgan kuzatuv fonuslari: raqibga ko‘rinmaydi */ wards: { x: number; y: number; z: number; team: 0 | 1; t: number }[] = []
  /** Minora yonidagi yo‘l katagi: bot o‘rmon tomonda qolib ketmay, yo‘lda kutadi */ private stands = new Map<number, number>()
  private stand(f: Unit) { let c = this.stands.get(f.id); if (c === undefined) { const m = this.s.map; c = f.fort!.cell; const h = this.s.center(f.team ? m.start : m.spawn); let bd = 1e9; for (let i = 0; i < m.w * m.h; i++) if (m.ground[i] === PATH && walkable(m, i, this.s.blocked)) { const X = i % m.w + .5, Z = ((i / m.w) | 0) + .5, d = Math.hypot(X - f.x, Z - f.z) + Math.hypot(X - h.x, Z - h.z) * .3 + neighbours(m, i).filter(n => m.ground[n] !== PATH).length; if (d < bd) { bd = d; c = i } } this.stands.set(f.id, c) } return c }
  private to = new Map<number, Int16Array>(); private camps: Camp[] = []; private queue: { t: number; def: CharacterDef; team: 0 | 1; lane: number; kind: number; up: number }[] = []; private runeT: number; private wildT: number; private bossT = 0; private lookT = 0; private doors: number[][] = [[], []]; private late: [number, number][] = []; private meet: [number, number] = [-1, -1]; private meetT = 90; private calm = new Map<number, boolean>(); private calmT = 0
  constructor(private s: Sim, private b: Block, defs: (k: string) => CharacterDef[], assets: Map<string, AssetDef>) {
    const m = s.map, A = m.spawn, B = m.start; this.ready = this.timer = this.runeT = num(b, 'first'); this.T = TEMPOS[b.p.pace === 'full' ? 'full' : 'fast']; this.wildT = this.ready + this.T.wild0; this.sight = [new Uint8Array(m.w * m.h), new Uint8Array(m.w * m.h)]
    /* Yurak va minoralar: uchinchi minora qo‘rg‘on ichida, tepalikda, kazarmalar darrov orqasida */ const own = (id: string) => assets.get(id) ?? starterAssets().find(a => a.id === id)!; this.cart = own('ballista')
    // Xaritada yo‘llar belgilanmagan bo‘lsa, ikki qo‘rg‘on orasida bitta to‘g‘ri yo‘l bo‘ladi
    this.routes = (m.lanes?.length ? m.lanes : [[]]).map(l => [A, ...l, B])
    // Oddiy askarlar ikki tomonda ham bir xil kuchda: faqat ko‘rinishi har xil
    const even = (k: string) => defs(k).map((d): CharacterDef => ({ ...d, trait: 'none', stats: { ...d.stats, armor: 10, resist: 0, bounty: 1, siege: false } }))
    this.pool = { blue: defs('blue'), red: defs('red'), bfoot: even('bfoot'), rfoot: even('rfoot'), bbow: even('bbow'), rbow: even('rbow'), wild: defs('wild'), boss: defs('boss') }
    this.machine = this.dummy('arava', 'Qamal aravasi', 150, 10, 30)
    if (A < 0 || B < 0) return
    const pick = (k: string) => ((b.p[k] ?? []) as string[]).map(i => assets.get(i)).filter(a => !!a?.tower) as AssetDef[], blue = pick('forts'), red = pick('rforts'), cores = ['core', 'rcore'].map(k => assets.get(b.p[k] as string)), any = cores[0] ?? [...assets.values()].find(a => a.kind === 'castle'), sets = [blue, red.length && blue.length ? red : blue], barns = [own('kazarma'), own(red.length ? 'qora-kazarma' : 'kazarma')], P = this.routes.map(r => walkWay(m, r))
    for (const team of [0, 1] as const) this.routes.forEach((_, lane) => { const W = team ? [...P[lane]].reverse() : P[lane]; this.doors[team][lane] = W[awayStep(m, W, 8)] ?? W[0] })
    for (const f of fortsOf(m, !!blue.length)) { const set = sets[f.team], d = f.tier === CORE ? cores[f.team] ?? any : f.rax !== undefined ? barns[f.team] : f.tier === 4 ? set[set.length - 1] : set[Math.min(f.tier, set.length) - 1]; if (!d) continue; const u = this.raise(f.team, f.lane, f.tier, f.cell, d, f.rax); if (f.tier === CORE) this.cores[f.team] = u }
    // Ikki tomon qo‘shini birinchi minoralarining qoq o‘rtasida uchrashadi: yo‘li qisqasi biroz kechroq chiqadi
    this.late = this.routes.map((_, lane) => { const t1 = ([0, 1] as const).map(t => this.forts.find(f => f.team === t && f.fort!.lane === lane && f.fort!.tier === 1)?.fort!.cell ?? -1); return t1[0] < 0 || t1[1] < 0 ? [0, 0] : headStart(m, P[lane], [this.doors[0][lane], this.doors[1][lane]], t1 as [number, number]).map(d => d / TROOPSPEED(m)) as [number, number] })
    this.camps = [...(m.camps ?? []).map((cell, i) => ({ cell, ids: [], size: m.sizes?.[i] ?? i % 3, boss: false })), ...(m.pit !== undefined && m.pit >= 0 ? [{ cell: m.pit, ids: [], size: 3, boss: true }] : [])]; for (const c of this.camps) if (c.boss) this.fill(c)
    // Har jamoaning o‘yinchidan bo‘sh o‘rinlarini bot qahramonlar egallaydi: ikki chekka yo‘lga ikkitadan, o‘rtaga bittadan
    const order = this.routes.length === 3 ? [[1], [1, 0], [0, 2, 1], [0, 2, 1, 2], [0, 2, 1, 2, 0]][Math.min(5, num(b, 'size')) - 1] : this.routes.map((_, i) => i)
    for (const team of [0, 1] as const) { const L = this.pool[team ? 'red' : 'blue'], mine = s.players.filter(p => p.unit && p.side === team), free = L.filter(d => !mine.some(p => p.unit!.def.id === d.id)); for (let i = mine.length; i < num(b, 'size') && L.length; i++) { if (i === mine.length) for (let a = free.length - 1; a > 0; a--) { const b = Math.floor(s.r() * (a + 1)); [free[a], free[b]] = [free[b], free[a]] } const D = free.length ? free : L, k = i - mine.length, u = s.unit(D[k % D.length], s.around(team ? B : A, i), 1, team, 'champ'); u.lane = order[k % order.length]; u.home = team ? B : A; u.kit = newHero(); this.study(u); s.fit(u); u.hp = u.max; s.units.push(u) } }
    for (const p of s.players) if (p.unit) { s.fit(p.unit); p.unit.hp = p.unit.max }
  }
  private pool: Record<'blue' | 'red' | 'bfoot' | 'rfoot' | 'bbow' | 'rbow' | 'wild' | 'boss', CharacterDef[]>; private machine: CharacterDef
  private dummy(id: string, name: string, hp: number, damage: number, armor: number) { return this.s.addDef({ id, name, race: 'human', hair: 'none', beard: 'none', hat: 'none', outfit: 'tunic', weapon: 'none', offhand: 'none', back: 'none', body: { height: 1.6, width: 1, head: 1 }, colors: { skin: '#9a927f', hair: '#9a927f', main: '#a89c84', second: '#8a7f70', pants: '#8a7f70', metal: '#8a7f70' }, stats: { hp, speed: 0, damage, armor, resist: 0, bounty: 1, siege: false } }) }
  private raise(team: 0 | 1, lane: number, tier: number, cell: number, def: AssetDef, rax?: 0 | 1) {
    const s = this.s, T = def.tower, core = tier === CORE, [hp, dmg] = core ? [num(this.b, 'hp'), 0] : rax !== undefined ? [RAX[rax], 0] : TOWER[tier - 1], c = this.dummy(`fort-${def.id}-${tier}-${rax ?? 't'}`, rax === undefined ? def.name : rax ? 'Kamonchilar kazarmasi' : 'Piyodalar kazarmasi', core || rax !== undefined ? hp : Math.round(hp * Math.sqrt((def.hp ?? 150) / 150)), T && !core ? Math.round(dmg * (.6 + .4 * T.damage / 13)) : 0, core ? 20 : Math.max(20, def.armor ?? 0)), u = s.unit(c, cell, 1, team, 'fort')
    u.max = u.hp = c.stats.hp; u.dmg = c.stats.damage; u.fort = { lane, tier, cell, def, rax, range: core || rax !== undefined ? 0 : Math.max(4.2, (T?.range ?? 3) + .9) }; u.home = cell; s.blocked[cell] = 1; s.map.items[cell] = null; s.units.push(u); this.forts.push(u); return u
  }
  /** Har nishon uchun masofalar maydoni. Katta xaritada joy ko‘p oladi, shuning uchun eng ko‘p ishlatilgani qoladi. */
  private path(cell: number) { let f = this.to.get(cell); if (f) this.to.delete(cell); else { f = field(this.s.map, cell, false, this.s.blocked); if (this.to.size > 160) this.to.delete(this.to.keys().next().value!) } this.to.set(cell, f); return f }
  private down(team: number, lane: number, tier: number, rax?: 0 | 1) { const L = this.forts.filter(q => q.team === team && q.fort!.lane === lane && q.fort!.tier === tier && q.fort!.rax === rax); return !L.length || L.every(q => q.dead >= 0) }
  /** Binoga hozir zarar yetadimi: avval oldidagisi qulashi kerak. Qalqon ostida hech biriga yetmaydi. */
  open(u: Unit) {
    const f = u.fort; if (!f) return true; if (this.glyph[u.team as 0] > 0) return false; if (f.tier === 1) return true
    if (f.rax !== undefined) return this.down(u.team, f.lane, 3); if (f.tier < 4) return this.down(u.team, f.lane, f.tier - 1); if (f.tier === 4) return this.routes.some((_, l) => this.down(u.team, l, 3)); return this.down(u.team, -1, 4) && this.routes.some((_, l) => this.down(u.team, l, 3))
  }
  /** Yaqinda raqib askari bo‘lmasa, ichkaridagi bino kam zarar oladi va tiklanadi. */
  /** Jang boshlanganidan beri o‘tgan soniya */ get age() { return Math.max(0, this.s.time - this.ready) }
  soft(u: Unit) { return (this.calm.get(u.id) ? .25 : 1) * (1 + Math.max(0, this.age / 60 - this.T.wear[0]) * this.T.wear[1]) }
  /** Jamoaning c katakka eng yaqin turgan binosi: ko‘chish uchun. */
  /** Ko‘chish: shu katakka eng yaqin o‘z binosi yoki yo‘ldagi askari. */
  near(team: number, c: number) { const p = this.s.center(c); let b: Unit | null = null, bd = 1e9; for (const u of this.s.units) if (u.team === team && u.dead < 0 && (u.fort || u.ai === 'lane')) { const d = Math.hypot(u.x - p.x, u.z - p.z); if (d < bd) { bd = d; b = u } } return b }
  shield(side: 0 | 1) { if (this.glyphCd[side] > 0) return false; this.glyph[side] = 5; this.glyphCd[side] = this.T.glyph; for (const u of this.forts) if (u.team === side && u.dead < 0) this.s.emit('heal', u, .4, '#8fd0ff', { by: -1, s: 1.4 }); return true }
  /** Raqib qahramon qahramonimizni ursa, yaqin minora unga o‘tadi. */
  alarm(src: Unit, u: Unit) { for (const f of this.forts) if (f.team === u.team && f.dead < 0 && f.fort!.range && Math.hypot(src.x - f.x, src.z - f.z) < f.fort!.range) { if (f.prey !== src) f.goal = 0; f.prey = src; f.hold = 2.5 } }
  ward(u: Unit) { const t = u.team as 0 | 1; if (this.wards.some(w => w.team === t && Math.hypot(w.x - u.x, w.z - u.z) < 3)) return false; const L = this.wards.filter(w => w.team === t); if (L.length >= 4) this.wards.splice(this.wards.indexOf(L[0]), 1); this.wards.push({ x: u.x, y: u.y, z: u.z, team: t, t: this.T.ward }); this.lookT = 0; return true }
  private power() { return 1 + this.s.time / 60 * this.T.grow }

  // --- Ko‘rish: jamoadagi har qahramon, askar va bino atrofini ochadi. Daraxt, devor va balandlik to‘sadi
  seen(side: number, u: Unit) { if (u.team === side || u.fort) return true; if (u.buff.hide > 0) return false; const c = this.s.cellAt(u.x, u.z); return c >= 0 && this.sight[side as 0]?.[c] === 1 }
  look(dt: number) {
    if ((this.lookT -= dt) > 0) return; this.lookT = .2; const s = this.s, m = s.map, W = m.w, done = new Set<number>()
    for (const t of [0, 1] as const) this.sight[t].fill(0)
    // Fonus balandda turadi: daraxt to‘smaydi
    for (const w of this.wards) { const c = s.cellAt(w.x, w.z), G = this.sight[w.team]; for (let z = -6; z <= 6; z++) for (let x = -6; x <= 6; x++) { const X = c % W + x, Z = ((c / W) | 0) + z; if (x * x + z * z <= 40 && X >= 0 && Z >= 0 && X < W && Z < m.h) G[Z * W + X] = 1 } }
    for (const u of s.units) {
      if (u.team === 2 || u.dead >= 0) continue; const R = u.fort ? SEE.fort : u.kit ? SEE.hero : SEE.troop, c = s.cellAt(u.x, u.z); if (c < 0) continue
      const key = (c * 2 + u.team) * 3 + (u.fort ? 0 : u.kit ? 1 : 2); if (done.has(key)) continue; done.add(key)
      const G = this.sight[u.team], x0 = c % W, z0 = (c / W) | 0, L = m.level[c], r = Math.ceil(R), R2 = R * R; G[c] = 1
      // Chetdagi har katakka nur: to‘siqqacha hammasi ochiladi
      const ray = (ax: number, az: number) => { const N = Math.max(Math.abs(ax), Math.abs(az)); for (let i = 1; i <= N; i++) { const dx = Math.round(ax * i / N), dz = Math.round(az * i / N), d = dx * dx + dz * dz; if (d > R2) return; const X = x0 + dx, Z = z0 + dz; if (X < 0 || Z < 0 || X >= W || Z >= m.h) return; const q = Z * W + X; if (m.level[q] > L && d > 9 && !u.fort) return; G[q] = 1; if (m.items[q] && d > 1) return } }
      for (let i = -r; i <= r; i++) { ray(i, -r); ray(i, r); ray(-r, i); ray(r, i) }
    }
  }

  step(dt: number) {
    const s = this.s, T = this.T; for (const t of [0, 1] as const) { this.glyph[t] = Math.max(0, this.glyph[t] - dt); this.glyphCd[t] = Math.max(0, this.glyphCd[t] - dt) } if (this.wards.length) this.wards = this.wards.filter(w => (w.t -= dt) > 0); this.look(dt)
    if ((this.timer -= dt) <= 0) { if (!this.n) for (const p of s.players) p.picked = true; this.timer = T.gap; this.n++; for (const team of [0, 1] as const) this.routes.forEach((_, lane) => this.muster(team, lane)) }
    if (this.queue.length) this.queue = this.queue.filter(q => {
      if ((q.t -= dt) > 0) return true
      const u = s.unit(q.def, this.doors[q.team][q.lane] ?? (q.team ? this.routes[q.lane].at(-1)! : this.routes[q.lane][0]), 1, q.team, 'lane'), k = this.power(), D = q.team === s.tough ? { hp: s.hard.hp ** .2, dmg: s.hard.dmg ** .2 } : { hp: 1, dmg: 1 }, [hp, dmg] = TROOP[q.kind]; u.max = u.hp = Math.round(hp * k * D.hp * [1, 1.6, 2.4][q.up]); u.dmg = dmg * k * D.dmg * [1, 1.5, 2.2][q.up]; u.speed = TROOPSPEED(s.map); u.lane = q.lane; u.kind = q.kind; u.super = q.up; s.units.push(u); return false
    })
    if ((this.wildT -= dt) <= 0) { this.wildT = T.wild; for (const c of this.camps) if (!c.boss && !s.units.some(u => u.dead < 0 && (c.ids.includes(u.id) || (u.team !== 2 && Math.hypot(u.x - c.cell % s.map.w - .5, u.z - ((c.cell / s.map.w) | 0) - .5) < 3)))) this.fill(c) }
    const B = this.camps.find(c => c.boss); if (B && !s.units.some(u => B.ids.includes(u.id) && u.dead < 0)) { if (this.bossT <= 0) this.bossT = T.boss[0] + s.time % 1 * (T.boss[1] - T.boss[0]); else if ((this.bossT -= dt) <= 0) this.fill(B) }
    // Daryo belgilari: ikki joyda, biri doim oltin. Olinmagani yangisiga joy beradi
    const R = s.map.runes; if (R?.length && (this.runeT -= dt) <= 0) { const k = this.n % R.length, first = s.time < this.ready + 5; this.runeT = T.rune; s.drops = s.drops.filter(d => d.kind !== 'rune'); const P = ['dbl', 'fast', 'mend', 'veil'] as RuneId[]; R.slice(0, 2).forEach((c, i) => s.drops.push({ kind: 'rune', rune: first || i === k ? 'gold' : P[(this.n * 7 + Math.floor(s.time)) % 4], ...s.center(c), vx: 0, vz: 0, t: 0 })) }
    if (s.drops.some(d => d.kind === 'rune')) s.drops = s.drops.filter(d => { if (d.kind !== 'rune') return true; const u = s.units.find(e => e.kit && e.dead < 0 && Math.hypot(e.x - d.x, e.z - d.z) < 1); if (u) this.grab(u, d.rune!); return !u })
    // Yaqinida raqib askari yo‘q ichki binolar tinch: kam zarar oladi va tiklanadi
    if ((this.calmT -= dt) <= 0) { this.calmT = .5; for (const f of this.forts) if (f.dead < 0 && f.fort!.tier > 1) { const c = !s.units.some(u => u.ai === 'lane' && u.team !== f.team && u.dead < 0 && Math.hypot(u.x - f.x, u.z - f.z) < 7.5); this.calm.set(f.id, c); if (c && f.hp < f.max) f.hp = Math.min(f.max, f.hp + f.max * .012) } }
    for (const u of s.units) if (u.kit) {
      const h = u.kit; for (let i = 0; i < 4; i++) if (h.cd[i] > 0) h.cd[i] = Math.max(0, h.cd[i] - dt); if (h.soul > 0) h.soul = Math.max(0, h.soul - dt); if (u.dead >= 0) continue
      const st = s.stat(u), m = u.buff.mend > 0 ? .045 : 0; u.hp = Math.min(u.max, u.hp + ((st.regen ?? 0) + u.max * m + (u.buff.drink > 0 ? (110 + u.max * .25) / 8 : 0)) * dt); h.mp = Math.min(h.mmax, h.mp + ((st.mreg ?? 0) + h.mmax * m + (u.buff.brew > 0 ? (50 + h.mmax * .3) / 12 : 0)) * dt)
      // Uy bulog‘i: o‘z qo‘rg‘onida jon va mana tez to‘ladi
      if (u.home >= 0) { const q = s.center(u.home); if (Math.hypot(q.x - u.x, q.z - u.z) < 3.6) { u.hp = Math.min(u.max, u.hp + u.max * .15 * dt); h.mp = Math.min(h.mmax, h.mp + h.mmax * .15 * dt) } }
    }
    if ((this.meetT -= dt) <= 0) { this.meetT = 45; for (const t of [0, 1] as const) this.meet[t] = this.n < 9 ? -1 : this.front(t) }
  }
  /** Bitta yo‘lga navbatdagi qo‘shin: piyodalar, kamonchi, ba’zan arava. Raqib kazarmasi qulagan bo‘lsa kuchliroq. */
  private muster(team: 0 | 1, lane: number) {
    const foot = this.pool[team ? 'rfoot' : 'bfoot'], bow = this.pool[team ? 'rbow' : 'bbow'], k = num(this.b, 'troop') + Math.min(2, Math.floor(this.age / 60 / this.T.more)), wait = this.late[lane]?.[team] ?? 0, foe = 1 - team, has = this.forts.some(f => f.fort!.rax !== undefined), up = (r: 0 | 1) => !has ? 0 : this.mega[foe] ? 2 : this.down(foe, lane, 3, r) ? 1 : 0; let t = 0
    const add = (L: CharacterDef[], kind: number, u: number) => { if (L.length) { this.queue.push({ t: t + wait, def: L[this.n % L.length], team, lane, kind, up: u }); t += .5 } }
    for (let i = 0; i < k; i++) add(foot, 0, up(0)); add(bow.length ? bow : foot, bow.length ? 1 : 0, up(1)); if (this.n % this.T.cart === 0) add([this.machine], 2, this.mega[foe] ? 1 : 0)
  }
  /** Qo‘shini eng oldinga o‘tgan yo‘l: bot qahramonlar o‘sha yerga yig‘iladi. */
  private front(team: 0 | 1) { const s = this.s, h = s.center(team ? this.routes[0].at(-1)! : this.routes[0][0]); let b = -1, bd = 0; for (const u of s.units) if (u.ai === 'lane' && u.team === team && u.dead < 0 && !u.life) { const d = Math.hypot(u.x - h.x, u.z - h.z); if (d > bd) { bd = d; b = u.lane } } return b }
  grab(u: Unit, r: RuneId) {
    const s = this.s, p = s.players[u.player], R = RUNES[r]; s.emit('loot', u, .3, R.color, { by: u.player }); if (r === 'gold') { const k = Math.round((60 + this.age / 60 * 5) * this.T.gold); if (p) { p.purse += k; s.emit('gold', u, .9, undefined, { n: k, by: u.player }) } s.study(u, 80 * this.T.xp) } else u.buff[r === 'veil' ? 'hide' : r] = R.len
    if (p) { p.got = 'rune:' + r; p.gotN++ }
  }
  /** Mahorat bilan chaqirilgan yordamchilar: eng yaqin yo‘ldan hujumga boradi. */
  call(u: Unit, k: number, d: number, clone = false) {
    const s = this.s, L = clone ? [u.def] : this.pool[u.team === 1 ? 'rfoot' : 'bfoot']; if (!L.length) return; let lane = 0, bd = 1e9; this.routes.forEach((r, i) => r.forEach(c => { const q = s.center(c), v = Math.hypot(q.x - u.x, q.z - u.z); if (v < bd) { bd = v; lane = i } })); if (u.ai === 'champ') lane = u.lane
    for (let i = 0; i < k; i++) { const e = s.unit(L[0], s.around(s.cellAt(u.x, u.z), i + 1), 1, u.team, 'lane'); e.max = e.hp = Math.round(clone ? u.max * .4 : 50 + d * 1.6); e.dmg = clone ? u.dmg * .35 : 4 + d * .16; e.speed = clone ? u.speed : 2.2; e.trait = 'none'; e.lane = lane; e.life = clone ? 12 : 25; e.way = this.leg(e); s.units.push(e) }
  }
  /** Turgan joyidan keyingi burilish: orqaga qaytib yurmasin. */
  private leg(u: Unit) { const s = this.s, r = u.team ? [...this.routes[u.lane]].reverse() : this.routes[u.lane]; let b = 1, bd = 1e9; for (let i = 1; i < r.length; i++) { const p = s.center(r[i - 1]), q = s.center(r[i]), dx = q.x - p.x, dz = q.z - p.z, t = Math.max(0, Math.min(1, ((u.x - p.x) * dx + (u.z - p.z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(p.x + dx * t - u.x, p.z + dz * t - u.z); if (d < bd) { bd = d; b = i } } return b }
  private fill(c: Camp) {
    const s = this.s, W = this.pool.wild, D = c.boss ? this.pool.boss[0] : W[Math.min(c.size, W.length - 1)]; c.ids = []; if (!D) return; const k = this.power(), [n, hp, dmg] = c.boss ? [1, 1700, 30] : WILD[c.size]
    for (let i = 0; i < n; i++) { const u = s.unit(D, c.boss ? c.cell : s.around(c.cell, i), 1, 2, 'wild'); u.boss = c.boss; u.kind = c.size; u.home = s.cellAt(u.x, u.z); u.max = u.hp = Math.round(hp * k); u.dmg = dmg * k; u.speed = 2.1; if (c.boss) u.ox = u.oz = 0; u.rot = Math.PI / 4; s.units.push(u); c.ids.push(u.id) }
  }
  /** Bot bo‘sh ochkolarini o‘zi taqsimlaydi. */
  study(u: Unit) { for (let i = nextLearn(u.kit!); i >= 0; i = nextLearn(u.kit!)) this.s.learn(u, i) }
  /** Yiqilgan bino yo‘lni bo‘shatadi. Birinchi minora qulasa qalqon yangilanadi. */
  fell(u: Unit, _deny = false) { this.s.blocked[u.fort!.cell] = 0; this.to.clear(); const t = u.team as 0 | 1; if (u.fort!.tier === 1) this.glyphCd[t] = 0; const R = this.forts.filter(f => f.team === t && f.fort!.rax !== undefined); if (R.length && R.every(f => f.dead >= 0)) this.mega[t] = 1 }
  back(u: Unit) { return Math.max(num(this.b, 'back') / 2, (u.kit?.rank ?? 1) * this.T.back) }
  /** Yengilgan uchun mukofot: one – oxirgi zarbani berganga, all – butun jamoaga, xp – yaqindagi qahramonlarga bo‘linadi. */
  pay(u: Unit, src: Unit | null) {
    const T = src?.team; if (T === 2) return { all: 0, one: 0, xp: 0 }; const f = u.fort
    if (u.boss) return { all: 200, one: 200, xp: 500 }; if (f) return f.rax !== undefined ? { all: f.rax ? 150 : 250, one: 0, xp: 0 } : f.tier === CORE ? { all: 0, one: 0, xp: 0 } : { all: [160, 190, 220, 250][f.tier - 1], one: 150, xp: 0 }
    if (u.kit) return { all: 0, one: 200 + u.kit.rank * 9, xp: 100 + u.kit.rank * 42 }; if (u.life) return { all: 0, one: 15, xp: 12 }
    const [xp, one] = (u.ai === 'wild' ? WILD[u.kind].slice(3) : TROOP[u.kind].slice(2)); return { all: 0, one, xp: xp * (u.super ? .5 : 1) }
  }

  move(u: Unit, dt: number) { if (u.ai === 'fort') return this.guard(u, dt); if (u.ai === 'wild') return this.wild(u, dt); return this.march(u, dt) }
  private guard(u: Unit, dt: number) {
    const s = this.s, F = u.fort!; u.kx = u.kz = 0; if (!F.range) return
    let t = u.prey; if (t && (t.dead >= 0 || t.buff.hide > 0 || Math.hypot(t.x - u.x, t.z - u.z) > F.range + .3)) { t = u.prey = null; u.hold = 0 }
    if ((u.think -= dt) <= 0) { u.think = .3; if (!t || (t.kit && u.hold <= 0)) { let bs = 1e9; let b: Unit | null = null; for (const e of s.units) if (e.team === 1 - u.team && e.dead < 0 && !e.fort && !(e.buff.hide > 0)) { const d = Math.hypot(e.x - u.x, e.z - u.z); if (d > F.range) continue; const v = d + (e.ai === 'lane' ? 0 : 20) - (e === t ? 6 : 0); if (v < bs) { bs = v; b = e } } if (b !== t) u.goal = 0; t = u.prey = b } }
    if (!t) { u.goal = 0; return } s.turn(u, Math.atan2(t.x - u.x, t.z - u.z), dt)
    if (u.cd <= 0) { u.cd = 1.05; u.t = 0; const at = F.def.tower!.attack; u.goal = t.kit ? Math.min(5, u.goal + 1) : 0; s.emit('shoot', u, 1); s.shots.push({ kind: at === 'bolt' ? 'magic' : at, x: u.x, y: u.y + 1.3, z: u.z, target: t, tx: t.x, ty: t.y + .4, tz: t.z, speed: 9, size: 3, dmg: u.dmg * (t.kit ? 1 + u.goal * .08 : 1.1) * (1 + s.time / 60 * this.T.grow * .5), team: u.team, dead: false, from: u, splash: F.def.tower!.splash, chill: 1 - F.def.tower!.slow / 100, magic: false }) }
  }
  private go(u: Unit, f: Int16Array, dt: number, v: number) {
    const s = this.s; let c = s.cellAt(u.x, u.z); if (f[c] < 0) { const n = neighbours(s.map, c).find(q => f[q] >= 0); if (n === undefined) return s.act(u, 'idle'); c = n }
    // Bir necha katak oldinga qarab yuradi: burilishlar zinapoya bo‘lib qolmaydi
    let t = c; for (let i = 0; i < 3; i++) { const q = s.next(f, t); if (q < 0) break; t = q }
    const k = this.trail.get(u.id) ?? { x: -9, z: -9, t: 0, slow: 0 }; this.trail.set(u.id, k); k.slow -= dt; if ((k.t -= dt) <= 0) { if (Math.hypot(k.x - u.x, k.z - u.z) < .2) k.slow = 1.2; k.x = u.x; k.z = u.z; k.t = .5 }
    const p = s.center(t); if (k.slow <= 0 && s.straight(u, p)) return this.lead(u, p.x + u.ox * 1.6, p.z + u.oz * 1.6, dt, v); const q = s.center(Math.max(0, s.next(f, c))); this.lead(u, q.x, q.z, dt, v)
  }
  private lead(u: Unit, x: number, z: number, dt: number, v: number) { const s = this.s, dx = x - u.x, dz = z - u.z, d = Math.hypot(dx, dz); if (d < .08) return s.act(u, 'idle'); const k = Math.min(1, v * s.pace(u) / u.speed * dt / d); s.turn(u, Math.atan2(dx, dz), dt); s.act(u, u.speed > 1.7 ? 'run' : 'walk'); s.slide(u, dx * k, dz * k); s.push(u, dt) }
  private hit(u: Unit, t: Unit, dt: number, rate: number) { const s = this.s; s.turn(u, Math.atan2(t.x - u.x, t.z - u.z), dt); if (u.cd <= 0) { u.cd = rate; s.strike(u, t) } if (u.busy <= 0) s.act(u, 'idle'); s.push(u, dt) }
  private wild(u: Unit, dt: number) {
    const s = this.s, h = s.center(u.home), away = Math.hypot(h.x - u.x, h.z - u.z); let t = u.prey
    if (t && (t.dead >= 0 || Math.hypot(t.x - h.x, t.z - h.z) > (u.boss ? 4.5 : 6) || t.dash > 9)) t = u.prey = null
    if (!t && (u.think -= dt) <= 0) { u.think = .4; let bd = 2.2; for (const e of s.units) if (e.dead < 0 && (e.ai === 'player' || e.ai === 'champ')) { const d = Math.hypot(e.x - u.x, e.z - u.z); if (d < bd) { bd = d; t = e } } if (t) for (const e of s.units) if (e.ai === 'wild' && e.dead < 0 && !e.prey && Math.hypot(e.x - u.x, e.z - u.z) < 3) e.prey = t }
    if (u.busy > 0) return
    if (t) { const d = Math.hypot(t.x - u.x, t.z - u.z); if (u.boss) s.think(u, dt, t, 8); if (d < (isRanged(u.def) ? 3.4 : u.boss ? 1.6 : 1)) { if (u.boss && u.cd <= 0) return s.slam(u, t); return this.hit(u, t, dt, 1.3) } return this.go(u, this.path(s.cellAt(t.x, t.z)), dt, u.speed) }
    if (away > .5) return this.go(u, this.path(u.home), dt, u.speed * 1.3); u.hp = Math.min(u.max, u.hp + u.max * .2 * dt); s.act(u, 'idle')
  }
  /** Bot qahramonning mahoratlari: qahramonga yoki to‘dalanganga ishlatadi, manasini bekorga sarflamaydi. */
  private mind(u: Unit, t: Unit | null, near: number, flee: boolean) {
    const s = this.s, h = u.kit!, K = kitOf(u.def).skills; if ((u.skill -= .25) > 0 || u.busy > 0 || u.mute > 0) return; 
    for (const i of [3, 0, 1, 2]) {
      const k = K[i], sp = s.magic.spell(u, i); if (!sp || !h.lv[i] || h.cd[i] > 0 || h.mp < k.mana) continue; const d = t ? Math.hypot(t.x - u.x, t.z - u.z) : 99; if (!s.magic.wise(u, i, t, d, near, flee)) continue
      u.skill = s.hard.dmg > 1.2 && u.team === s.tough ? .9 : 1.5; const away = flee && (sp.aim === 'leap' || sp.aim === 'dash') ? s.center(u.home) : null; if (away || !t || !s.magic.harms(sp) || sp.aim === 'ally' || sp.aim === 'all') { if (s.castKit(u, i, away ?? undefined)) return; continue }
      // Zarar beradiganidan oldin tayyorlanadi: nomi va doirasi ko‘rinadi, qochib ulgursa bo‘ladi
      const T = .5, e = t; s.tell(u, i, T); u.busy = T + .05; u.act = 'cast'; u.t = 0; u.rot = Math.atan2(t.x - u.x, t.z - u.z); const at = { x: t.x, z: t.z }; if (sp.aim === 'spot' || (sp.aim === 'self' && sp.r)) s.fx.push({ type: 'warn', x: sp.aim === 'self' ? u.x : t.x, y: t.y, z: sp.aim === 'self' ? u.z : t.z, s: sp.r ?? 1, t: T })
      s.wait(T, () => { if (u.dead < 0 && u.stun <= 0) s.castKit(u, i, sp.aim === 'self' ? undefined : sp.aim === 'spot' || sp.aim === 'line' || sp.aim === 'cone' || sp.aim === 'dash' ? at : e.dead < 0 ? { x: e.x, z: e.z } : at) }); return
    }
  }
  private march(u: Unit, dt: number) {
    const s = this.s, champ = u.ai === 'champ', foe = 1 - u.team, r = u.team ? [...this.routes[u.lane]].reverse() : this.routes[u.lane], reach = isRanged(u.def) ? champ ? 4.2 : 3.4 : u.kind === 2 ? 4.4 : .95
    if (champ && (u.age += dt) > 15) { u.age = 0; s.fit(u); const m = this.meet[u.team as 0]; if (m >= 0 && m !== u.lane && u.id % 3) { u.lane = m; u.way = this.leg(u) } }
    if ((u.think -= dt) <= 0) {
      u.think = .22 + (u.id % 5) * .02; let b: Unit | null = null, bs = 1e9, near = 0, danger = false
      for (const e of s.units) { if (e.dead >= 0) continue
        if (e.team === u.team) { if (champ && e.ai === 'lane' && e.hp < e.max * .5 && s.hard.dmg >= 1 && Math.hypot(e.x - u.x, e.z - u.z) < reach && s.lethal(u, e) && -1.5 < bs) { bs = -1.5; b = e } continue } if (e.team !== foe) continue
        const d = Math.hypot(e.x - u.x, e.z - u.z) - girth(e); if (d > (champ ? 5.4 : u.kind === 2 ? 4.6 : 3.6) || !this.seen(u.team, e)) continue; if (!e.fort) near++; else { if (champ && e.fort.range && d + girth(e) < e.fort.range + .5 && !s.units.some(q => q.team === u.team && q.ai === 'lane' && q.dead < 0 && Math.hypot(q.x - e.x, q.z - e.z) < e.fort!.range)) danger = true; if (!this.open(e)) continue }
        if (Math.abs(e.y - u.y) > 1.1) continue; const v = d + (e.fort ? champ ? .5 : u.kind === 2 ? -6 : 1 : e.ai === 'lane' ? champ && s.lethal(u, e) ? -3.2 : 0 : champ ? -1 - (1 - e.hp / e.max) * 3 : 1.4); if (v < bs) { bs = v; b = e } }
      u.prey = b; if (champ) { if (u.hp < u.max * .32) u.flee = true; else if (u.hp > u.max * .85 && u.flee) { u.flee = false; u.way = this.leg(u) } u.goal = danger ? 1 : 0; this.mind(u, b && b.team !== u.team ? b : null, near, u.flee) }
    }
    if (u.busy > 0) return
    if (champ && (u.flee || u.goal === 1)) { const h = s.center(u.home); if (u.flee && Math.hypot(h.x - u.x, h.z - u.z) < 1.6) return s.act(u, 'idle'); return this.go(u, this.path(u.home), dt, u.speed) }
    const t = u.prey && u.prey.dead < 0 && !(u.prey.buff.hide > 0 && u.prey.team !== u.team) ? u.prey : null
    if (t) { const d = Math.hypot(t.x - u.x, t.z - u.z) - girth(t); if (d < reach) { if (u.kind === 2 && !champ) return this.lob(u, t, dt); return this.hit(u, t, dt, champ ? s.beat(u) : 1.25) } return t.fort ? this.go(u, this.path(t.fort.cell), dt, u.speed) : s.straight(u, t) ? this.lead(u, t.x, t.z, dt, u.speed) : this.go(u, this.path(s.cellAt(t.x, t.z)), dt, u.speed) }
    // Bot qahramon qo‘shinsiz oldinga chiqib ketmaydi
    if (champ && this.alone(u)) { const f = this.post(u), c = f ? this.stand(f) : -1, q = c >= 0 ? s.center(c) : null; if (!q || Math.hypot(q.x - u.x, q.z - u.z) < 2) return s.act(u, 'idle'); u.way = this.leg(u); return this.go(u, this.path(c), dt, u.speed) }
    if (u.way < r.length - 1) { const p = s.center(r[u.way]); if (u.think > .2) u.line = s.straight(u, p); if (Math.hypot(p.x - u.x, p.z - u.z) < 2.4 || this.path(r[u.way])[s.cellAt(u.x, u.z)] < 0) { u.way++; u.line = false } else if (u.line) return this.lead(u, p.x + u.ox * 2.4, p.z + u.oz * 2.4, dt, u.speed) }
    const core = this.cores[foe]; this.go(u, this.path(u.way >= r.length - 1 && core ? core.fort!.cell : r[u.way]), dt, u.speed)
  }
  /** Qamal aravasi: sekin, lekin uzoqdan og‘ir o‘q otadi. */
  private lob(u: Unit, t: Unit, dt: number) { const s = this.s; s.turn(u, Math.atan2(t.x - u.x, t.z - u.z), dt); s.act(u, 'idle'); s.push(u, dt); if (u.cd > 0) return; u.cd = 2.6; s.emit('shoot', u, .5); s.shots.push({ kind: 'cannon', x: u.x, y: u.y + .6, z: u.z, target: t, tx: t.x, ty: t.y + .4, tz: t.z, speed: 7, size: 1.7, dmg: u.dmg, team: u.team, dead: false, from: u, splash: .7 }) }
  /** Yonida o‘z qo‘shini bormi. Bo‘lmasa bot yo‘lidagi eng oldingi minorasiga qaytib kutadi. */
  private alone(u: Unit) { return !this.s.units.some(e => e.dead < 0 && e.team === u.team && e.ai === 'lane' && Math.hypot(e.x - u.x, e.z - u.z) < 7) }
  private post(u: Unit) { let b: Unit | null = null; for (const f of this.forts) if (f.team === u.team && f.dead < 0 && f.fort!.range && (f.fort!.lane === u.lane || f.fort!.lane < 0) && (!b || f.fort!.tier < b.fort!.tier)) b = f; return b ?? this.cores[u.team as 0] }
}
