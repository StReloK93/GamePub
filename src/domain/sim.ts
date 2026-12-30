import type { AssetDef, AssetKind, Block, CharacterDef, Game, GameMap } from './types'
import { isRanged } from './characters'
import { walkStep } from './walk'
import { field, GRASS, neighbours, PATH, route, WATER } from './map'
import { reliefOf } from './relief'
import { DASH_CD, needXp, POWERS, SPIN_CD, type PowerId } from './powers'
import { rng, type Rng } from './util'

export type Act = 'idle' | 'walk' | 'run' | 'attack' | 'shoot' | 'cast' | 'die' | 'cheer' | 'work' | 'sneak'
/** Kim boshqaradi: o‘yinchi, bazaga yuruvchi, dushman izlovchi, qidiruvchi yoki yashirinuvchi. */
export type Ai = 'player' | 'base' | 'hunt' | 'seek' | 'hide'
export interface Unit {
  id: number; def: CharacterDef; team: 0 | 1; ai: Ai; player: number; x: number; y: number; z: number; rot: number; hp: number; max: number; speed: number; dmg: number
  act: Act; t: number; cd: number; slow: number; flash: number; dead: number; ox: number; oz: number; wave: WaveRun | null; busy: number
  /** Yashirinuvchi: tutilganmi. Bot uchun: qayerga ketyapti */
  caught: boolean; goal: number; nav: Int16Array | null; think: number; home: number
  /** Itarilish tezligi, boshliqmi, sapchish vaqti va yo‘nalishi */
  kx: number; kz: number; boss: boolean; dash: number; dx: number; dz: number; /** Zarbadan keyingi qisqa himoya */ safe: number
}
export type Res = 'wood' | 'stone' | 'food'
export interface Player { name: string; side: 0 | 1; unit: Unit | null; input: { x: number; z: number }; bag: Record<Res, number>; food: number; level: number; revive: number; gone: boolean
  /** Uchqun, daraja, tanlangan kuchlar va hozir taklif qilingan uchtasi */
  xp: number; rank: number; powers: Partial<Record<PowerId, number>>; offer: PowerId[]; offerT: number
  combo: number; comboT: number; best: number; chain: number; chainT: number; dashCd: number; spinCd: number; orbit: number }
export interface Drop { kind: 'xp' | 'heart'; x: number; y: number; z: number; vx: number; vz: number; t: number }
export interface Tower { cell: number; def: AssetDef; level: number; cd: number; rot: number; spent: number; kick: number }
export interface Shot { kind: 'arrow' | 'cannon' | 'ice' | 'magic'; x: number; y: number; z: number; target: Unit; tx: number; ty: number; tz: number; speed: number; dmg: number; team: 0 | 1; dead: boolean; from?: Unit }
export interface Gem { cell: number; x: number; y: number; z: number; taken: boolean }
export interface Build { cell: number; kind: 'wall' | 'fire'; hp: number; max: number }
export type FxType = 'level' | 'power' | 'boss' | 'dash' | 'spin' | 'heart' | 'xp' | 'hit' | 'boom' | 'die' | 'coin' | 'build' | 'base' | 'chop' | 'pick' | 'found' | 'eat' | 'shoot' | 'swing' | 'wave'
export type Fx = { type: FxType; x: number; y: number; z: number; color?: string; /** Zarar miqdori, ikki karra zarba, burilish, radius va kimniki */ n?: number; crit?: boolean; r?: number; s?: number; by?: number } | { type: 'warn'; x: number; y: number; z: number; s: number; t: number } | { type: 'bolt'; x: number; y: number; z: number; x2: number; y2: number; z2: number }
export type Cmd = { t: 'build'; c: number; id: string } | { t: 'up' | 'sell'; c: number } | { t: 'eat' } | { t: 'next' } | { t: 'dash' } | { t: 'spin' } | { t: 'pick'; i: number } | { t: 'weapon' } | { t: 'make'; k: Build['kind'] }
interface WaveRun { block: Block; n: number; timer: number; queue: CharacterDef[]; gap: number; left: number; open: boolean }
export interface Seat { name: string; side?: 0 | 1; char?: string }
export interface SimOptions { seed?: number; stress?: number; seats?: Seat[] }
export const MAX_TOWER = 3, MAX_WEAPON = 5, CONE = .95
const n = (b: Block, k: string) => Number(b.p[k]), NODE: Partial<Record<AssetKind, Res>> = { tree: 'wood', rock: 'stone', crystal: 'stone', bush: 'food' }

/**
 * O‘yin qoidalarini yurituvchi. Janrni bilmaydi: qaysi bloklar borligiga qarab ishlaydi.
 * Grafikaga va tarmoqqa bog‘liq emas, shuning uchun alohida sinaladi.
 */
export class Sim {
  units: Unit[] = []; players: Player[] = []; towers: Tower[] = []; shots: Shot[] = []; gems: Gem[] = []; builds: Build[] = []; drops: Drop[] = []; fx: Fx[] = []
  gold = 0; baseHp = 0; baseMax = 0; time = 0; kills = 0; taken = 0; score: [number, number] = [0, 0]
  /** Natija 0-tomon (o‘yin egasi) uchun. 1-tomondagi o‘yinchiga teskarisi. */
  result: 'win' | 'lose' | null = null; day = 1; hideT = 0
  waves: WaveRun[] = []; map: GameMap; blocked: Uint8Array; mapDirty = false; towerSet: AssetDef[] = []
  has: Partial<Record<Block['type'], Block>> = {}
  private r: Rng; private uid = 1; private toBase: Int16Array; private toTeam: [Int16Array, Int16Array]; private thru: Int16Array; private drawn = false; private aimT = 0
  private later: { t: number; fn: () => void }[] = []; private pool: Map<WaveRun, CharacterDef[]>
  private nodes = new Map<number, number>(); private regrow: { cell: number; id: string; t: number }[] = []; private fell = false

  constructor(public game: Game, private chars: Map<string, CharacterDef>, private assets: Map<string, AssetDef>, private opt: SimOptions = {}) {
    this.r = rng(opt.seed ?? 1); const m = this.map = game.map, N = m.w * m.h
    this.blocked = new Uint8Array(N); const rt = route(m); this.toBase = rt.field; this.drawn = rt.drawn; this.toTeam = [new Int16Array(N).fill(-1), new Int16Array(N).fill(-1)]; this.thru = this.toTeam[0]
    for (const b of game.blocks) { this.has[b.type] ??= b; if (b.type === 'waves') this.waves.push({ block: b, n: 0, timer: n(b, 'first'), queue: [], gap: 0, left: 0, open: false }) }
    this.pool = new Map(this.waves.map(w => [w, this.defs(w.block, 'chars')]))
    const { hero, towers, gold, base, gems, seek, team, bag } = this.has
    if (towers) this.towerSet = (towers.p.set as string[]).map(i => assets.get(i)).filter(a => !!a?.tower) as AssetDef[]
    if (gold) this.gold = n(gold, 'start')
    if (base) this.baseHp = this.baseMax = n(base, 'hp')
    const seats = opt.stress ? [] : opt.seats ?? [{ name: '' }], hiderSide: 0 | 1 = seek?.p.role === 'seek' ? 1 : 0
    for (const [i, s] of seats.entries()) {
      const side = seek || team ? s.side ?? 0 : 0, start = n(bag ?? { id: '', type: 'bag', p: { start: 0 } }, 'start')
      const p: Player = { name: s.name, side, unit: null, input: { x: 0, z: 0 }, bag: { wood: start, stone: start, food: start }, food: 100, level: 1, revive: 0, gone: false, xp: 0, rank: 0, powers: {}, offer: [], offerT: 0, combo: 0, comboT: 0, best: 0, chain: 0, chainT: 0, dashCd: 0, spinCd: 0, orbit: 0 }; this.players.push(p)
      const role = seek ? (side === hiderSide ? 'hider' : 'seeker') : '', d = (s.char && chars.get(s.char)) || (role === 'seeker' ? this.defs(seek!, 'seeker')[0] : undefined) || (hero && chars.get(hero.p.char as string)) || (seek ? this.defs(seek, role === 'seeker' ? 'seeker' : 'hiders')[0] : team ? this.defs(team, side ? 'red' : 'blue')[0] : undefined)
      if (!d || !(hero || seek || team) || m.spawn < 0) continue
      const from = (role === 'seeker' || (team && side === 1)) && m.start >= 0 ? m.start : m.spawn
      const u = p.unit = this.unit(d, this.around(from, i), 1, side, 'player'); u.player = i; u.home = from; this.units.push(u)
      if (role === 'seeker') u.speed *= 1 + n(seek!, 'fast') / 100
    }
    if (seek && !opt.stress) {
      this.hideT = n(seek, 'wait'); const cnt = (side: number) => this.players.filter(p => p.side === side && p.unit).length
      const H = this.defs(seek, 'hiders'), S = this.defs(seek, 'seeker')
      for (let i = cnt(hiderSide); i < n(seek, 'nh') && H.length; i++) this.units.push(this.unit(H[i % H.length], this.around(m.spawn, i), 1, hiderSide, 'hide'))
      for (let i = cnt(1 - hiderSide); i < n(seek, 'ns') && S.length; i++) { const u = this.unit(S[i % S.length], this.around(m.start, i), 1, (1 - hiderSide) as 0 | 1, 'seek'); u.speed *= 1 + n(seek, 'fast') / 100; this.units.push(u) }
    }
    if (team && !opt.stress) for (const side of [0, 1] as const) { const D = this.defs(team, side ? 'red' : 'blue'), have = this.players.filter(p => p.side === side && p.unit).length; for (let i = have; i < n(team, 'size') && D.length; i++) { const u = this.unit(D[i % D.length], this.around(side ? m.start : m.spawn, i), 1, side, 'hunt'); u.home = side ? m.start : m.spawn; this.units.push(u) } }
    if (gems && m.spawn >= 0) {
      const f = field(m, m.spawn, false), cells = [...f.keys()].filter(i => f[i] > 2 && i !== m.start && i !== m.base)
      for (let i = 0; i < n(gems, 'n') && cells.length; i++) { const c = cells.splice(Math.floor(this.r() * cells.length), 1)[0]; this.gems.push({ cell: c, ...this.center(c), taken: false }) }
    }
    this.aim()
  }
  private defs(b: Block, k: string) { const v = b.p[k]; return (Array.isArray(v) ? v : [v as string]).map(c => this.chars.get(c)).filter(c => !!c) as CharacterDef[] }
  /** Bitta joydan chiqadiganlar ustma-ust tushmasin: i-chi eng yaqin ochiq katak. */
  private around(c: number, i: number) { if (c < 0) return Math.max(0, this.map.spawn); const f = field(this.map, c, false), a = [...f.keys()].filter(q => f[q] >= 0).sort((x, y) => f[x] - f[y] || x - y); return a[Math.min(i, a.length - 1)] ?? c }
  groundAt(x: number, z: number) { return reliefOf(this.map).at(x, z) }
  center(c: number) { const x = c % this.map.w + .5, z = ((c / this.map.w) | 0) + .5; return { x, y: this.groundAt(x, z), z } }
  cellAt(x: number, z: number) { const X = Math.floor(x), Z = Math.floor(z); return X < 0 || Z < 0 || X >= this.map.w || Z >= this.map.h ? -1 : Z * this.map.w + X }
  private unit(def: CharacterDef, cell: number, k: number, team: 0 | 1, ai: Ai): Unit {
    const hp = Math.round(def.stats.hp * k)
    return { id: this.uid++, def, team, ai, player: -1, ...this.center(cell), rot: Math.PI / 4, hp, max: hp, speed: def.stats.speed, dmg: def.stats.damage, act: 'idle', t: this.r() * 2, cd: .4, slow: 0, flash: 0, dead: -1, ox: (this.r() - .5) * .5, oz: (this.r() - .5) * .5, wave: null, busy: 0, caught: false, goal: -1, nav: null, think: this.r() * .3, home: cell, kx: 0, kz: 0, boss: false, dash: 0, dx: 0, dz: 0, safe: 0 }
  }
  get hero() { return this.players[0]?.unit ?? null }
  get enemies() { let k = 0; for (const u of this.units) if (u.team === 1 && u.dead < 0) k++; return k }
  get waveInfo() { const w = this.waves[0]; return w ? { n: w.n, of: n(w.block, 'count'), next: w.n < n(w.block, 'count') && (w.block.p.when !== 'night' || this.day < .5) ? Math.max(0, w.timer) : -1 } : null }
  get days() { const b = this.has.night; return b ? Math.floor(this.time / (2 * n(b, 'len'))) : 0 }
  /** Hali topilmagan yashirinuvchilar */
  get hidden() { return this.units.filter(u => this.isHider(u) && !u.caught).length }
  get hiderSide(): 0 | 1 { return this.has.seek?.p.role === 'seek' ? 1 : 0 }
  isHider(u: Unit) { return !!this.has.seek && (u.team === this.hiderSide || u.caught) }
  isSeeker(u: Unit) { return !!this.has.seek && u.team !== this.hiderSide && !u.caught }
  get seeRange() { return this.has.seek ? n(this.has.seek, 'see') : 0 }

  command(pi: number, c: Cmd): boolean {
    const p = this.players[pi]; if (this.result || !p) return false
    switch (c.t) {
      case 'build': { const d = this.towerSet.find(a => a.id === c.id); return !!d && p.side === 0 && this.build(c.c, d) }
      case 'up': case 'sell': { const t = this.towerAt(c.c); if (!t || p.side !== 0) return false; if (c.t === 'up') return this.upgrade(t); this.sell(t); return true }
      case 'eat': { if (!this.has.hunger || p.bag.food < 1 || p.food >= 100 || !p.unit || p.unit.dead >= 0) return false; p.bag.food--; p.food = Math.min(100, p.food + n(this.has.hunger, 'gives')); this.emit('eat', p.unit); return true }
      case 'weapon': { const k = this.weaponCost(p); if (k < 0 || p.bag.stone < k || !p.unit) return false; p.bag.stone -= k; p.level++; this.tune(p); this.emit('build', p.unit); return true }
      case 'make': return this.make(p, c.k)
      case 'pick': return this.pick(p, c.i)
      case 'dash': { const u = p.unit; if (!u || u.dead >= 0 || u.caught || p.dashCd > 0 || this.has.seek) return false; const l = Math.hypot(p.input.x, p.input.z); u.dx = l > .15 ? p.input.x / l : Math.sin(u.rot); u.dz = l > .15 ? p.input.z / l : Math.cos(u.rot); u.rot = Math.atan2(u.dx, u.dz); u.dash = .2; u.busy = 0; p.dashCd = DASH_CD; this.emit('dash', u, .1, undefined, { r: u.rot }); return true }
      case 'spin': { const u = p.unit; if (!u || u.dead >= 0 || u.caught || p.spinCd > 0 || this.has.seek) return false; p.spinCd = SPIN_CD; u.act = 'attack'; u.t = .12; u.busy = .45; const R = 2.1 * this.reach(p); this.emit('spin', u, .3, undefined, { s: R, by: u.player })
        for (const e of [...this.units]) if (e.team !== u.team && e.dead < 0 && Math.hypot(e.x - u.x, e.z - u.z) < R) this.hurt(e, u.dmg * 1.7, u.team, u, true, 7); return true }
      case 'next': for (const w of this.waves) if (w.n < n(w.block, 'count') && !w.queue.length) w.timer = 0; return true
    }
  }
  private emit(type: FxType, u: { x: number; y: number; z: number }, dy = 0, color?: string, more?: { n?: number; crit?: boolean; r?: number; s?: number; by?: number }) { if (this.fx.length < 200) this.fx.push({ type, x: u.x, y: u.y + dy, z: u.z, color, ...more }) }

  // --- Daraja va kuchlar
  need(p: Player) { return this.has.powers ? needXp(n(this.has.powers, 'every'), p.rank) : 0 }
  private pow(p: Player, k: PowerId) { return p.powers[k] ?? 0 }
  private reach(p: Player) { return 1 + .2 * this.pow(p, 'wide') }
  /** Qurol darajasi va kuchlardan kelib chiqadigan zarba, jon va tezlik. */
  private tune(p: Player) { const u = p.unit; if (!u) return; u.dmg = u.def.stats.damage * (1 + .4 * (p.level - 1)) * (1 + .25 * this.pow(p, 'sharp')); const m = Math.round(u.def.stats.hp * (1 + .3 * this.pow(p, 'heart'))); if (m > u.max) { u.max = m; u.hp = m } u.speed = u.def.stats.speed * (1 + .12 * this.pow(p, 'wind')) }
  private gain(p: Player, k: number) {
    if (!this.has.powers) return; p.xp += k; if (p.offer.length || p.xp < this.need(p)) return
    p.xp -= this.need(p); p.rank++; const pool = POWERS.filter(q => this.pow(p, q.id) < q.max && !(q.id === 'bolt' && p.unit && isRanged(p.unit.def) && this.pow(p, 'bolt') > 2)); p.offer = []; p.offerT = 0
    while (p.offer.length < 3 && pool.length) p.offer.push(pool.splice(Math.floor(this.r() * pool.length), 1)[0].id)
    if (p.unit) this.emit('level', p.unit, .2, undefined, { by: p.unit.player })
  }
  private pick(p: Player, i: number) { const k = p.offer[i]; if (!k) return false; p.powers[k] = this.pow(p, k) + 1; p.offer = []; this.tune(p); if (p.unit) p.unit.hp = Math.min(p.unit.max, p.unit.hp + p.unit.max * .2); if (p.unit) this.emit('power', p.unit, .2, undefined, { by: p.unit.player }); this.gain(p, 0); return true }
  private drop(u: Unit) {
    if (!this.has.powers) return; const k = u.boss ? 10 : 1
    for (let i = 0; i < k; i++) { const a = this.r() * 6.283, v = 1.2 + this.r() * (u.boss ? 3 : 1); this.drops.push({ kind: 'xp', x: u.x, y: u.y + .3, z: u.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, t: 0 }) }
    if (u.boss || this.r() < .1) this.drops.push({ kind: 'heart', x: u.x, y: u.y + .3, z: u.z, vx: 0, vz: 0, t: 0 })
    if (this.drops.length > 120) this.drops.splice(0, this.drops.length - 120)
  }
  private collect(dt: number) {
    for (const d of this.drops) {
      d.t += dt; const s = Math.exp(-dt * 5); d.x += d.vx * dt; d.z += d.vz * dt; d.vx *= s; d.vz *= s; d.y += (this.groundAt(d.x, d.z) + .22 - d.y) * Math.min(1, dt * 8); if (d.t < .35) continue
      let t: Player | null = null, bd = 2.3; for (const p of this.players) if (p.unit && p.unit.dead < 0) { const q = Math.hypot(p.unit.x - d.x, p.unit.z - d.z); if (q < bd) { bd = q; t = p } }
      if (!t) continue; const u = t.unit!; if (bd > .4) { const v = Math.min(1, dt * (6 + 5 * (2.3 - bd)) / bd); d.x += (u.x - d.x) * v; d.z += (u.z - d.z) * v; continue }
      d.t = 1e9; if (d.kind === 'heart') { u.hp = Math.min(u.max, u.hp + u.max * .25); this.emit('heart', u, .5) } else { this.emit('xp', u, .4, undefined, { by: u.player }); this.gain(t, 1) }
    }
    if (this.drops.some(d => d.t > 45)) this.drops = this.drops.filter(d => d.t < 45)
  }
  /** Har o‘yinchi uchun: kombo, tayyorlanish vaqtlari, atrofida uchadigan xanjarlar. */
  private heroes(dt: number) {
    for (const p of this.players) {
      p.dashCd = Math.max(0, p.dashCd - dt); p.spinCd = Math.max(0, p.spinCd - dt); if (p.combo && (p.comboT -= dt) <= 0) p.combo = 0; if ((p.chainT -= dt) <= 0) p.chain = 0
      if (p.offer.length && (p.offerT += dt) > 20) this.pick(p, 0)
      const u = p.unit, k = this.pow(p, 'blades'); if (!u || u.dead >= 0 || !k) continue
      const was = p.orbit; p.orbit += dt * 3.4; if (Math.floor(was / .35) === Math.floor(p.orbit / .35)) continue
      const R = this.bladeR(p); for (const e of this.units) if (e.team !== u.team && e.dead < 0) { const q = Math.hypot(e.x - u.x, e.z - u.z); if (q > R - .45 && q < R + .45) for (let i = 0; i < k; i++) { const a = p.orbit + i / k * 6.283, x = u.x + Math.cos(a) * R, z = u.z + Math.sin(a) * R; if (Math.hypot(e.x - x, e.z - z) < .62) { this.hurt(e, u.dmg * .5, u.team, u, false, 2); break } } }
    }
  }
  bladeR(p: Player) { return 1.25 * this.reach(p) }

  // --- Minoralar
  towerAt(c: number) { return this.towers.find(t => t.cell === c) }
  private occupied(c: number) { return this.players.some(p => p.unit && p.unit.dead < 0 && this.cellAt(p.unit.x, p.unit.z) === c) }
  canBuild(c: number) {
    const m = this.map
    if (c < 0 || m.ground[c] === WATER || m.ground[c] === PATH || m.items[c] || this.blocked[c] || c === m.start || c === m.base || c === m.spawn || this.occupied(c)) return false
    if (!this.waves.some(w => w.block.p.to === 'base') || this.drawn) return true
    this.blocked[c] = 1; const ok = route(m, this.blocked).ok; this.blocked[c] = 0; return ok
  }
  build(c: number, d: AssetDef, free = false) {
    if (!d.tower || (!free && this.gold < d.tower.price) || !this.canBuild(c)) return false
    if (!free) this.gold -= d.tower.price
    this.towers.push({ cell: c, def: d, level: 1, cd: .3, rot: Math.PI / 4, spent: d.tower.price, kick: 0 }); this.blocked[c] = 1; this.emit('build', this.center(c)); this.repath(); return true
  }
  private get boost() { return 1 + (this.has.towers ? n(this.has.towers, 'up') : 60) / 100 }
  stats(t: Tower) { const s = t.def.tower!; return { damage: s.damage * this.boost ** (t.level - 1), range: s.range * (1 + .12 * (t.level - 1)), rate: s.rate * (1 + .1 * (t.level - 1)) } }
  upgradeCost(t: Tower) { return t.level >= MAX_TOWER ? -1 : Math.round(t.def.tower!.price * .8 * t.level) }
  upgrade(t: Tower) { const c = this.upgradeCost(t); if (c < 0 || this.gold < c) return false; this.gold -= c; t.spent += c; t.level++; this.emit('build', this.center(t.cell)); return true }
  refund(t: Tower) { return Math.round(t.spent * .7) }
  sell(t: Tower) { this.gold += this.refund(t); this.towers = this.towers.filter(x => x !== t); this.blocked[t.cell] = 0; this.repath() }
  private repath() { if (!this.drawn && !this.opt.stress) this.toBase = route(this.map, this.blocked).field; this.aimT = 0 }

  // --- Yasash va resurslar
  cost(k: Build['kind']) { const b = this.has.craft; return b ? k === 'wall' ? { wood: n(b, 'wall'), stone: 0 } : { wood: n(b, 'fireW'), stone: n(b, 'fireS') } : { wood: 0, stone: 0 } }
  weaponCost(p: Player) { return !this.has.craft || p.level >= MAX_WEAPON ? -1 : n(this.has.craft, 'weapon') * p.level }
  /** O‘yinchi oldidagi katak: devor va gulxan shu yerga qo‘yiladi. */
  front(p: Player) { const u = p.unit; return u ? this.cellAt(u.x + Math.sin(u.rot) * .95, u.z + Math.cos(u.rot) * .95) : -1 }
  private make(p: Player, k: Build['kind']) {
    const c = this.front(p), q = this.cost(k); if (!this.has.craft || !p.unit || p.unit.dead >= 0 || !this.canBuild(c) || p.bag.wood < q.wood || p.bag.stone < q.stone) return false
    if (this.units.some(u => u.dead < 0 && this.cellAt(u.x, u.z) === c)) return false
    p.bag.wood -= q.wood; p.bag.stone -= q.stone; const hp = k === 'wall' ? 80 : 50; this.builds.push({ cell: c, kind: k, hp, max: hp }); this.blocked[c] = 1; this.emit('build', this.center(c)); this.repath(); return true
  }
  private wreck(b: Build, d: number) { b.hp -= d; const p = this.center(b.cell); this.emit('chop', p, .4); if (b.hp > 0) return; this.builds = this.builds.filter(x => x !== b); this.blocked[b.cell] = 0; this.emit('boom', p, .3); this.repath() }
  private nodeNear(u: Unit) { let best = -1, bd = 1.45; for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) { const c = this.cellAt(u.x + x, u.z + z); if (c < 0 || !this.map.items[c]) continue; const k = this.assets.get(this.map.items[c]!)?.kind; if (!k || !NODE[k]) continue; const q = this.center(c), d = Math.hypot(q.x - u.x, q.z - u.z); if (d < bd) { bd = d; best = c } } return best }
  private gather(p: Player, u: Unit, dt: number) {
    const b = this.has.gather, c = b ? this.nodeNear(u) : -1; if (c < 0 || !b) return false
    const id = this.map.items[c]!, res = NODE[this.assets.get(id)!.kind]!, cap = this.has.bag ? n(this.has.bag, 'cap') : 99
    if (p.bag[res] >= cap) return false
    const q = this.center(c); this.turn(u, Math.atan2(q.x - u.x, q.z - u.z), dt); this.act(u, 'work')
    if (u.cd > 0) return true
    u.cd = 1; const hp = (this.nodes.get(c) ?? 3) - 1; this.emit('chop', q, .5); if (hp > 0) { this.nodes.set(c, hp); return true }
    this.nodes.delete(c); p.bag[res] = Math.min(cap, p.bag[res] + n(b, res)); this.map.items[c] = null; this.mapDirty = true; this.regrow.push({ cell: c, id, t: n(b, 'back') }); this.emit('pick', q, .5, res === 'wood' ? '#a9744a' : res === 'stone' ? '#b4bcc2' : '#e4574a'); this.repath(); return true
  }

  // --- Ko‘rish
  sees(s: Unit, u: Unit) {
    const dx = u.x - s.x, dz = u.z - s.z, d = Math.hypot(dx, dz); if (d < .55) return true
    if (d > this.seeRange) return false
    if (this.map.ground[this.cellAt(u.x, u.z)] === GRASS && d > .9) return false
    if (d > 1 && (dx * Math.sin(s.rot) + dz * Math.cos(s.rot)) / d < Math.cos(CONE)) return false
    return this.clear(s.x, s.z, dx / d, dz / d, d) >= d - .01
  }
  /** Nur to‘siqqacha qancha masofa bosib o‘tadi. */
  clear(x: number, z: number, dx: number, dz: number, max: number) {
    const from = this.cellAt(x, z), L = this.map.level[from] ?? 0
    for (let d = .2; d < max; d += .2) { const c = this.cellAt(x + dx * d, z + dz * d); if (c < 0) return d; if (c !== from && (this.map.items[c] || this.blocked[c] || this.map.level[c] > L)) return d }
    return max
  }
  /** Shu tomon ko‘ziga ko‘rinadimi (qidiruvchi yashiringanni faqat topganda ko‘radi). */
  visibleTo(side: number, u: Unit) { return !this.has.seek || side === this.hiderSide || !this.isHider(u) || u.caught || this.units.some(s => this.isSeeker(s) && this.hideT <= 0 && this.sees(s, u)) }

  // --- Vaqt
  private aim() {
    const src = (team: number) => this.units.filter(u => u.team === team && u.dead < 0 && !u.caught).map(u => this.cellAt(u.x, u.z))
    const hunts = (t: number) => this.units.some(u => u.team === t && u.ai === 'hunt')
    if (hunts(1) || this.waves.some(w => w.block.p.to === 'hero')) { this.toTeam[0] = field(this.map, src(0), false, this.blocked); this.thru = this.builds.length ? field(this.map, src(0), false) : this.toTeam[0] }
    if (hunts(0)) this.toTeam[1] = field(this.map, src(1), false, this.blocked)
    this.aimT = .35
  }
  step(dt: number) {
    if (this.result) { for (const u of this.units) u.t += dt; return }
    this.time += dt; this.hideT = Math.max(0, this.hideT - dt)
    const nb = this.has.night; if (nb) { const L = n(nb, 'len'), p = this.time % (2 * L), e = Math.min(4, L / 3); this.day = p < L - e ? 1 : p < L ? (L - p) / e : p < 2 * L - e ? 0 : (p - 2 * L + e) / e }
    if (this.opt.stress) this.stress(); else this.runWaves(dt)
    if ((this.aimT -= dt) <= 0) this.aim()
    const L = this.later; this.later = []; for (const l of L) if ((l.t -= dt) <= 0) l.fn(); else this.later.push(l)
    if (this.regrow.length) this.regrow = this.regrow.filter(q => { if ((q.t -= dt) > 0 || this.blocked[q.cell] || this.units.some(u => u.dead < 0 && this.cellAt(u.x, u.z) === q.cell)) return true; this.map.items[q.cell] = q.id; this.mapDirty = true; this.repath(); return false })
    this.bins(); this.heroes(dt)
    for (const u of this.units) this.move(u, dt)
    if (this.drops.length) this.collect(dt)
    if (this.units.some(u => u.dead > 1.6 && !this.stays(u))) this.units = this.units.filter(u => u.dead <= 1.6 || this.stays(u))
    for (const t of this.towers) this.fire(t, dt)
    for (const s of this.shots) this.fly(s, dt)
    if (this.shots.some(s => s.dead)) this.shots = this.shots.filter(s => !s.dead)
    if (this.has.seek && this.hideT <= 0) this.catching()
    this.judge()
  }
  private stays(u: Unit) { return u.player >= 0 || u.caught || (!!this.has.team && u.home >= 0 && !u.wave) }
  private stress() {
    const p = [...this.pool.values()].flat(); if (!p.length) return
    const path = [...this.toBase.keys()].filter(i => this.toBase[i] > 0), want = this.opt.stress!
    while (this.units.length < want) this.units.push(this.unit(p[this.units.length % p.length], path[Math.floor(this.r() * path.length)], 1e6, 1, 'base'))
    if (this.units.length > want) this.units.length = want
  }
  setStress(k: number) { this.opt.stress = k }
  private runWaves(dt: number) {
    for (const w of this.waves) {
      const b = w.block, pool = this.pool.get(w)!; if (!pool.length || this.map.start < 0) continue
      if (w.queue.length) { if ((w.gap -= dt) <= 0) { const u = this.unit(w.queue.shift()!, this.map.start, (1 + n(b, 'power') / 100) ** (w.n - 1), 1, b.p.to === 'hero' ? 'hunt' : 'base'); u.wave = w; this.units.push(u); w.gap = Math.min(.6, n(b, 'gap') * .6 / (n(b, 'size') + n(b, 'more') * w.n)) } }
      else if (w.open && !w.left) { w.open = false; if (this.has.gold) this.gold += n(this.has.gold, 'wave') }
      if (b.p.when === 'night' && this.has.night && this.day > .5) continue
      if (w.n < n(b, 'count') && !w.queue.length && (w.timer -= dt) <= 0) {
        w.n++; w.timer = n(b, 'gap'); const k = n(b, 'size') + n(b, 'more') * (w.n - 1), kinds = Math.min(pool.length, 1 + Math.floor((w.n - 1) / 2))
        for (let i = 0; i < k; i++) w.queue.push(pool[kinds > 1 && i % 3 === 0 ? kinds - 1 : Math.floor(this.r() * Math.max(1, kinds - 1))])
        w.left += k; w.open = true; this.emit('wave', this.center(this.map.start), 0, undefined, { n: w.n })
        const bs = this.has.boss, bd = bs && w === this.waves[0] && w.n % n(bs, 'every') === 0 ? this.chars.get(bs.p.char as string) : undefined
        if (bs && bd) { const u = this.unit(bd, this.map.start, n(bs, 'hp') * (1 + n(b, 'power') / 100) ** (w.n - 1), 1, b.p.to === 'hero' ? 'hunt' : 'base'); Object.assign(u, { boss: true, wave: w, ox: 0, oz: 0, dmg: u.dmg * 1.3 }); w.left++; this.units.push(u); this.emit('boss', u, .5) }
      }
    }
  }
  private grid = new Map<number, Unit[]>()
  private bins() { this.grid.clear(); for (const u of this.units) if (u.dead < 0 && u.ai === 'hunt') { const c = this.cellAt(u.x, u.z), g = this.grid.get(c); if (g) g.push(u); else this.grid.set(c, [u]) } }
  private slide(u: Unit, dx: number, dz: number, round = true) { const p = walkStep(this.map, u, dx, dz, this.blocked, round); u.x = p.x; u.z = p.z }
  private act(u: Unit, a: Act) { if (u.act !== a) { u.act = a; if (a !== 'walk' && a !== 'run') u.t = 0 } }
  private turn(u: Unit, a: number, dt: number) { const d = Math.atan2(Math.sin(a - u.rot), Math.cos(a - u.rot)); u.rot += d * Math.min(1, dt * 12) }
  private nearFire(u: Unit) { for (const b of this.builds) if (b.kind === 'fire') { const p = this.center(b.cell); if (Math.hypot(p.x - u.x, p.z - u.z) < 2.6) return true } return false }
  private foe(u: Unit, R: number) { let t: Unit | null = null; for (const e of this.units) if (e.team !== u.team && e.dead < 0 && !e.caught) { const d = Math.hypot(e.x - u.x, e.z - u.z); if (d < R) { R = d; t = e } } return t }

  private move(u: Unit, dt: number) {
    u.t += dt * (u.act === 'walk' || u.act === 'run' ? Math.max(.6, u.speed * (u.slow > 0 ? .5 : 1) / (u.act === 'run' ? 2.4 : .86) / (u.boss ? 1.6 : 1)) : 1); u.flash = Math.max(0, u.flash - dt * 6); u.slow = Math.max(0, u.slow - dt); u.safe -= dt; u.cd -= dt; u.busy -= dt
    if (u.dead >= 0) {
      u.dead += dt; const p = this.players[u.player], wait = p ? p.revive : this.has.team ? n(this.has.team, 'back') : 1e9
      if (this.stays(u) && !u.caught && u.dead >= wait) { Object.assign(u, this.center(u.home), { hp: u.max, dead: -1, act: 'idle' }); if (p) p.food = Math.max(p.food, 50); this.emit('build', u); this.aimT = 0 }
      return
    }
    const c = this.cellAt(u.x, u.z); u.y += (this.groundAt(u.x, u.z) - u.y) * Math.min(1, dt * 25)
    if (u.kx || u.kz) { if (u.ai === 'hunt' || u.ai === 'player') this.slide(u, u.kx * dt, u.kz * dt, false); const q = Math.exp(-dt * 9); u.kx *= q; u.kz *= q; if (Math.abs(u.kx) + Math.abs(u.kz) < .1) u.kx = u.kz = 0 }
    if (u.caught) return this.act(u, 'sneak')
    if (u.ai === 'player') return this.movePlayer(u, dt)
    if (u.ai === 'seek' || u.ai === 'hide') return this.moveSneaky(u, dt)
    const far = isRanged(u.def) ? 3.6 : u.boss ? 1.45 : .85, h = this.opt.stress ? null : u.ai === 'hunt' ? this.foe(u, u.team ? 99 : 60) : this.players.length ? this.foe(u, far) : null, dh = h ? Math.hypot(h.x - u.x, h.z - u.z) : 99
    if (h && dh < far && Math.abs(h.y - u.y) < 1) { this.turn(u, Math.atan2(h.x - u.x, h.z - u.z), dt); if (u.cd <= 0) { u.cd = u.boss ? 2.4 : 1.3; if (this.heavy(u)) this.slam(u, h); else this.strike(u, h) } if (u.ai === 'hunt') { if (u.busy <= 0) this.act(u, 'idle'); this.push(u, dt); return } }
    if (u.busy > 0 && u.ai === 'hunt') return
    let v = u.speed * (u.slow > 0 ? .5 : 1); if (this.has.night && u.team === 1) { v *= 1 + (1 - this.day) * n(this.has.night, 'fast') / 100; if (this.builds.length && this.nearFire(u)) v *= .5 }
    let f = u.ai === 'hunt' ? this.toTeam[1 - u.team] : this.toBase
    if (u.ai === 'base' && f[c] === 0) {
      if (this.opt.stress) { Object.assign(u, this.center(this.map.start)); return }
      this.baseHp = Math.max(0, this.baseHp - (u.boss ? 5 : 1)); this.emit('base', this.center(this.map.base)); this.gone(u); u.dead = 9; return
    }
    if (u.ai === 'hunt' && !h) { this.act(u, 'idle'); return }
    if (u.ai === 'hunt' && u.team === 1 && f[c] < 0) f = this.thru
    const best = this.next(f, c); let tx: number, tz: number
    if (u.ai === 'hunt' && f[c] >= 0 && f[c] <= 1 && h) { tx = h.x; tz = h.z } else if (best < 0) { this.act(u, 'idle'); return } else {
      if (this.blocked[best]) { const b = this.builds.find(x => x.cell === best); if (b) { const p = this.center(best); this.turn(u, Math.atan2(p.x - u.x, p.z - u.z), dt); if (u.cd <= 0) { u.cd = 1.2; u.act = 'attack'; u.t = 0; u.busy = .5; this.wreck(b, u.dmg) } return } }
      const p = this.center(best); tx = p.x + u.ox; tz = p.z + u.oz
    }
    const dx = tx - u.x, dz = tz - u.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, v * dt / d)
    this.turn(u, Math.atan2(dx, dz), dt); this.act(u, u.speed > 1.7 ? 'run' : 'walk')
    if (u.ai === 'hunt') { this.slide(u, dx * k, dz * k); this.push(u, dt) } else { u.x += dx * k; u.z += dz * k }
  }
  private next(f: Int16Array, c: number) { let best = -1; for (const q of neighbours(this.map, c)) if (f[q] >= 0 && (best < 0 || f[q] < f[best]) && Math.abs(this.map.level[q] - this.map.level[c]) <= 1) best = q; return best }
  /** Bir-birining ustiga chiqib qolmasligi uchun qo‘shnilardan itariladi. */
  private push(u: Unit, dt: number) {
    let px = 0, pz = 0; const X = Math.floor(u.x), Z = Math.floor(u.z)
    for (let z = Z - 1; z <= Z + 1; z++) for (let x = X - 1; x <= X + 1; x++) for (const o of this.grid.get(z * this.map.w + x) ?? []) { if (o === u) continue; const dx = u.x - o.x, dz = u.z - o.z, d = Math.hypot(dx, dz); if (d < .46) { const k = (.46 - d) / (d + .01); px += (dx || (u.id - o.id) * .001) * k; pz += dz * k } }
    if (px || pz) { const l = Math.hypot(px, pz), k = Math.min(l, .5) / l * dt * 6; this.slide(u, px * k, pz * k, false) }
  }

  // --- Yashinmachoq botlari
  private moveSneaky(u: Unit, dt: number) {
    const seeker = u.ai === 'seek'; if (seeker && this.hideT > 0) return this.act(u, 'idle')
    u.think -= dt; const c = this.cellAt(u.x, u.z)
    if (seeker) {
      if (u.think <= 0) { u.think = .3; let t: Unit | null = null, bd = 99; for (const h of this.units) if (this.isHider(h) && !h.caught && this.sees(u, h)) { const d = Math.hypot(h.x - u.x, h.z - u.z); if (d < bd) { bd = d; t = h } } if (t) { this.goTo(u, this.cellAt(t.x, t.z)); u.slow = 0 } }
    } else if (u.think <= 0) {
      u.think = .4; let s: Unit | null = null, bd = 99; for (const q of this.units) if (this.isSeeker(q)) { const d = Math.hypot(q.x - u.x, q.z - u.z); if (d < bd) { bd = d; s = q } }
      if (u.goal < 0) this.goTo(u, this.hideSpot(u, s, false)); else if (s && this.hideT <= 0 && (bd < 1.8 || this.sees(s, u))) { u.think = 1.6; this.goTo(u, this.hideSpot(u, s, true)) }
    }
    if (u.busy > 0) { if (seeker) { u.rot += dt * 2.4 * (u.id % 2 ? 1 : -1); this.act(u, 'idle') } return }
    if (u.goal >= 0 && u.nav && c !== u.goal) {
      const b = this.next(u.nav, c); if (b < 0) { u.goal = -1; return }
      const p = this.center(b), dx = p.x - u.x, dz = p.z - u.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, u.speed * dt / d); this.turn(u, Math.atan2(dx, dz), dt); u.x += dx * k; u.z += dz * k; this.act(u, u.speed > 1.7 ? 'run' : 'walk'); return
    }
    const p = this.center(c), dx = p.x - u.x, dz = p.z - u.z; u.x += dx * Math.min(1, dt * 4); u.z += dz * Math.min(1, dt * 4)
    if (seeker) { u.busy = 1.6; const m = this.map, f = field(m, c, false, this.blocked), cells = [...f.keys()].filter(i => f[i] > 3); let g = -1, bs = -1e9; for (let i = 0; i < 6 && cells.length; i++) { const q = cells[Math.floor(this.r() * cells.length)], s = this.cover(q) * .5 + Math.min(f[q], 10) * .4 + this.r() * 8; if (s > bs) { bs = s; g = q } } if (g >= 0) this.goTo(u, g) }
    else this.act(u, 'sneak')
  }
  private goTo(u: Unit, c: number) { if (c === u.goal || c < 0) return; u.goal = c; u.nav = field(this.map, c, false, this.blocked) }
  private cover(c: number) { return (this.map.ground[c] === GRASS ? 4 : 0) + neighbours(this.map, c).filter(q => this.map.items[q] || this.map.level[q] > this.map.level[c]).length }
  private hideSpot(u: Unit, s: Unit | null, run: boolean) {
    const f = field(this.map, this.cellAt(u.x, u.z), false, this.blocked), cells = [...f.keys()].filter(i => f[i] > (run ? 2 : 0) && i !== this.map.start); let g = this.cellAt(u.x, u.z), bs = -1e9
    for (let i = 0; i < 22 && cells.length; i++) { const c = cells[Math.floor(this.r() * cells.length)], p = this.center(c), ds = s ? Math.hypot(p.x - s.x, p.z - s.z) : 0, v = this.cover(c) * 1.5 + Math.min(ds, 9) * (run ? 1 : .4) - f[c] * (run ? .1 : .15) - (this.units.some(o => o !== u && o.goal === c) ? 9 : 0) + this.r(); if (v > bs) { bs = v; g = c } }
    return g
  }
  private catching() {
    for (const s of this.units) if (this.isSeeker(s) && s.dead < 0) for (const h of this.units) if (h.team === this.hiderSide && !h.caught && Math.hypot(h.x - s.x, h.z - s.z) < .8 && this.sees(s, h)) {
      this.emit('found', h, .5); this.kills++; s.goal = -1
      if (this.has.seek!.p.then === 'join') { h.team = s.team; h.goal = -1; if (h.ai === 'hide') h.ai = 'seek'; h.think = 1; h.busy = 1; const p = this.players[h.player]; if (p) this.fell = true } else { h.caught = true; h.act = 'sneak'; h.t = 0; if (h.player >= 0) this.fell = true }
    }
  }

  private movePlayer(u: Unit, dt: number) {
    const p = this.players[u.player], l = Math.hypot(p.input.x, p.input.z), mv = l > .15, seek = !!this.has.seek
    if (this.isSeeker(u) && this.hideT > 0) return this.act(u, 'idle')
    if (u.dash > 0) { u.dash -= dt; this.slide(u, u.dx * 10.5 * dt, u.dz * 10.5 * dt); this.act(u, 'run'); return }
    if (mv) { const v = u.speed * (seek && l < .6 ? .45 : Math.min(1, l)), k = v / l * dt; this.slide(u, p.input.x * k, p.input.z * k); if (u.busy <= 0) { this.turn(u, Math.atan2(p.input.x, p.input.z), dt); this.act(u, seek && l < .6 ? 'sneak' : 'run') } }
    for (const g of this.gems) if (!g.taken && Math.hypot(g.x - u.x, g.z - u.z) < .7) { g.taken = true; this.taken++; if (this.has.gold) this.gold += n(this.has.gems!, 'pay'); this.emit('coin', g) }
    if (this.has.hunger) { p.food = Math.max(0, p.food - 100 / n(this.has.hunger, 'len') * dt); if (!p.food) { u.hp -= n(this.has.hunger, 'hurt') * dt; if (u.hp <= 0) return this.hurt(u, 1, null) } }
    if (this.builds.length && u.hp < u.max && this.nearFire(u)) u.hp = Math.min(u.max, u.hp + 3 * dt)
    if (seek) { if (!mv) this.act(u, u.team === this.hiderSide ? 'sneak' : 'idle'); return }
    const t = this.foe(u, (isRanged(u.def) ? 4.6 : 1.3) * this.reach(p))
    if (t) { if (u.busy > 0 || !mv) this.turn(u, Math.atan2(t.x - u.x, t.z - u.z), dt); if (u.cd <= 0) { u.cd = (isRanged(u.def) ? .7 : .5) * .82 ** this.pow(p, 'swift'); this.strike(u, t) } }
    else if (!mv && u.busy <= 0 && this.gather(p, u, dt)) return
    if (!mv && u.busy <= 0) this.act(u, 'idle')
  }
  /** Og‘ir dushman: avval yerda doira ko‘rinadi, qochib ulgursa zarba tegmaydi. */
  private heavy(u: Unit) { return u.team === 1 && !isRanged(u.def) && (u.boss || u.def.stats.damage >= 14) }
  private slam(u: Unit, t: Unit) {
    const T = u.boss ? .95 : .7, R = u.boss ? 1.7 : .95, d = Math.hypot(t.x - u.x, t.z - u.z) || 1, k = Math.min(d, u.boss ? 1.2 : .8), p = { x: u.x + (t.x - u.x) / d * k, y: t.y, z: u.z + (t.z - u.z) / d * k }
    u.act = 'attack'; u.t = -(T - .3) ; u.busy = T + .25; u.cd = T + (u.boss ? 1.5 : 1); this.fx.push({ type: 'warn', ...p, s: R, t: T })
    this.later.push({ t: T, fn: () => { if (u.dead >= 0) return; this.emit('boom', p, .1, '#d9b98a'); for (const e of this.units) if (e.team !== u.team && e.dead < 0 && Math.hypot(e.x - p.x, e.z - p.z) < R) this.hurt(e, u.dmg * 1.25, u.team, u, false, 6) } })
  }
  private strike(u: Unit, t: Unit) {
    const far = isRanged(u.def), a: Act = u.def.weapon === 'bow' ? 'shoot' : u.def.weapon === 'staff' ? 'cast' : 'attack'
    const P = this.players[u.player]; if (P) { P.chain = P.chainT > 0 ? P.chain % 3 + 1 : 1; P.chainT = 1.3 } const third = !!P && P.chain === 3, arc = P ? 1.5 * this.reach(P) * (third ? 1.2 : 1) : 1.45
    u.act = a; u.t = 0; u.busy = .42; if (P) this.emit(far ? 'shoot' : 'swing', u, .35, undefined, { r: u.rot, s: arc, crit: third, by: u.player })
    this.later.push({ t: far ? .34 : .2, fn: () => {
      if (u.dead >= 0) return
      if (far) this.shots.push({ kind: a === 'cast' ? 'magic' : 'arrow', x: u.x, y: u.y + .55, z: u.z, target: t, tx: t.x, ty: t.y + .45, tz: t.z, speed: P ? 10 : 6, dmg: u.dmg * (third ? 1.6 : 1), team: u.team, dead: false, from: u })
      else if (P) { for (const e of this.units) if (e.team !== u.team && e.dead < 0) { const dx = e.x - u.x, dz = e.z - u.z, d = Math.hypot(dx, dz); if (d < arc + (e.boss ? .4 : 0) && (d < .5 || (dx * Math.sin(u.rot) + dz * Math.cos(u.rot)) / d > (third ? -.3 : .1))) this.hurt(e, u.dmg * (third ? 1.6 : 1), u.team, u, false, third ? 6 : 3) } }
      else if (Math.hypot(t.x - u.x, t.z - u.z) < 1.2) this.hurt(t, u.dmg, u.team, u, false, 1.5)
    } })
  }
  private gone(u: Unit) { if (u.wave) { u.wave.left--; u.wave = null } }
  /** src: kim urdi; push: qancha kuch bilan itaradi. Sapchiyotgan o‘yinchiga zarba tegmaydi. */
  hurt(u: Unit, d: number, by: 0 | 1 | null, src: Unit | null = null, crit = false, push = 0) {
    if (u.dead >= 0 || (by !== null && (u.dash > 0 || u.safe > 0))) return; if (u.player >= 0 && by !== null) u.safe = .3
    const P = src && this.players[src.player]
    if (P) {
      if (!crit && this.r() < .08 + .12 * this.pow(P, 'luck')) { crit = true; d *= 2 }
      if (this.pow(P, 'frost')) u.slow = Math.max(u.slow, 1)
      if (this.pow(P, 'bolt') && P.chain === 3 && push > 1) this.leap(u, src, d * .5, 1 + this.pow(P, 'bolt'))
    }
    if (src && push) { const x = u.x - src.x, z = u.z - src.z, l = Math.hypot(x, z) || 1, k = push * (u.boss ? .12 : 1) / Math.max(.7, u.def.body.width); u.kx += x / l * k; u.kz += z / l * k }
    u.hp -= d; u.flash = .8; this.emit('hit', u, .5, undefined, { n: Math.max(1, Math.round(d)), crit, r: src ? Math.atan2(u.x - src.x, u.z - src.z) : 0, by: src ? src.player : -1, s: u.player >= 0 ? 1 : 0 })
    if (u.hp > 0) return
    u.hp = 0; u.dead = 0; u.act = 'die'; u.t = 0; this.emit('die', u, .3, u.def.colors.main, { s: u.boss ? 2 : 1, by: src ? src.player : -1, r: src ? Math.atan2(u.x - src.x, u.z - src.z) : 0, n: P ? P.combo + 1 : 0 }); if (P && u.team !== src!.team) { P.combo++; P.comboT = 3; P.best = Math.max(P.best, P.combo); if (this.pow(P, 'drain')) src!.hp = Math.min(src!.max, src!.hp + src!.max * .02 * this.pow(P, 'drain')) } if (by !== null) this.score[by]++
    if (u.team === 1) { this.kills++; if (this.has.gold) this.gold += n(this.has.gold, 'kill') * (u.boss ? 8 : 1); this.drop(u) }
    this.gone(u)
    if (u.player >= 0) { this.players[u.player].revive = this.has.hero ? n(this.has.hero, 'revive') : this.has.team ? n(this.has.team, 'back') : 5; this.fell = true }
  }
  /** Chaqmoq yaqin dushmanlarga sakraydi. */
  private leap(from: Unit, src: Unit, d: number, k: number) {
    const done = new Set([from]); let a = from
    for (let i = 0; i < k; i++) { let b: Unit | null = null, bd = 2.4; for (const u of this.units) if (u.team !== src.team && u.dead < 0 && !done.has(u)) { const q = Math.hypot(u.x - a.x, u.z - a.z); if (q < bd) { bd = q; b = u } } if (!b) return; this.fx.push({ type: 'bolt', x: a.x, y: a.y + .5, z: a.z, x2: b.x, y2: b.y + .5, z2: b.z }); done.add(b); this.hurt(b, d, src.team, src); a = b }
  }
  private fire(t: Tower, dt: number) {
    const s = this.stats(t), p = this.center(t.cell), y = p.y + 1; t.kick = Math.max(0, t.kick - dt * 5); t.cd -= dt
    const f = this.toBase; let best: Unit | null = null, bs = 1e9
    if (t.cd > .12 && t.cd > dt) return
    for (const u of this.units) { if (u.team === 0 || u.dead >= 0) continue; const dx = u.x - p.x, dz = u.z - p.z; if (dx * dx + dz * dz > s.range * s.range) continue; const c = this.cellAt(u.x, u.z), k = u.ai !== 'base' ? dx * dx + dz * dz : f[c] + (t.def.tower!.attack === 'ice' && u.slow > .3 ? 40 : 0); if (k < bs) { bs = k; best = u } }
    if (!best) return
    const a = Math.atan2(best.x - p.x, best.z - p.z); t.rot += Math.atan2(Math.sin(a - t.rot), Math.cos(a - t.rot)) * Math.min(1, dt * 18)
    if (t.cd > 0) return
    t.cd = 1 / s.rate; t.kick = 1; t.rot = a; const at = t.def.tower!.attack
    if (at === 'bolt') {
      let from = { x: p.x, y: y + .25, z: p.z }, cur: Unit | null = best; const done = new Set<Unit>()
      for (let k = 0; k < 3 && cur; k++) { this.fx.push({ type: 'bolt', ...from, x2: cur.x, y2: cur.y + .5, z2: cur.z }); this.hurt(cur, s.damage * (1 - k * .25), 0); done.add(cur); from = { x: cur.x, y: cur.y + .5, z: cur.z }; let nx: Unit | null = null, nd = 1.9; for (const u of this.units) if (u.team === 1 && u.dead < 0 && !done.has(u)) { const d = Math.hypot(u.x - from.x, u.z - from.z); if (d < nd) { nd = d; nx = u } } cur = nx }
    } else { this.emit('shoot', p); this.shots.push({ kind: at, x: p.x + Math.sin(a) * .3, y, z: p.z + Math.cos(a) * .3, target: best, tx: best.x, ty: best.y + .4, tz: best.z, speed: at === 'cannon' ? 6 : 10, dmg: s.damage, team: 0, dead: false }) }
  }
  private fly(s: Shot, dt: number) {
    const aimed = s.team === 1 && s.target?.player >= 0 // o‘yinchi o‘qdan qochib qutula oladi
    if (s.target.dead < 0 && !aimed) { s.tx = s.target.x; s.ty = s.target.y + .4; s.tz = s.target.z }
    const dx = s.tx - s.x, dy = s.ty - s.y, dz = s.tz - s.z, d = Math.hypot(dx, dy, dz), k = s.speed * dt
    if (d > k) { s.x += dx / d * k; s.y += dy / d * k; s.z += dz / d * k; return }
    s.dead = true
    if (s.kind === 'cannon') { this.emit('boom', { x: s.tx, y: s.ty, z: s.tz }); for (const u of this.units) if (u.team !== s.team && u.dead < 0 && Math.hypot(u.x - s.tx, u.z - s.tz) < 1.15) this.hurt(u, s.dmg, s.team) }
    else if (s.target.dead < 0 && (!aimed || Math.hypot(s.target.x - s.tx, s.target.z - s.tz) < .55)) { if (s.kind === 'ice') s.target.slow = 1.6; this.hurt(s.target, s.dmg, s.team, s.from ?? null, false, s.from ? 2 : 0) }
  }
  private judge() {
    if (this.opt.stress) return
    const end = (r: 'win' | 'lose') => { if (this.result) return; this.result = r; for (const u of this.units) if (u.dead < 0 && !u.caught && u.team === (r === 'win' ? 0 : 1)) { u.act = 'cheer'; u.t = 0 } }
    // Hamma o‘yinchi yiqilsa (yoki topilsa) "qahramon yiqilsa / topilsa" sharti ishlaydi
    const mine = this.players.filter(p => p.unit && p.side === 0 && !p.gone), out = this.fell && mine.length > 0 && mine.every(p => p.unit!.dead >= 0 || p.unit!.caught || p.unit!.team !== p.side); this.fell = false
    for (const b of this.game.blocks) if (b.type === 'lose') { const w = b.p.when; if ((w === 'base' && this.baseMax > 0 && this.baseHp <= 0) || ((w === 'hero' || w === 'caught') && out) || (w === 'time' && this.time >= n(b, 'n')) || (w === 'score' && this.score[1] >= n(b, 'n'))) end('lose') }
    for (const b of this.game.blocks) if (b.type === 'win') {
      const w = b.p.when
      if ((w === 'waves' && this.waves.length > 0 && this.waves.every(q => q.n >= n(q.block, 'count') && !q.queue.length && q.left <= 0)) || (w === 'time' && this.time >= n(b, 'n')) || (w === 'kills' && this.kills >= n(b, 'n')) || (w === 'gems' && this.gems.length > 0 && this.taken >= this.gems.length)
        || (w === 'found' && !!this.has.seek && this.hidden === 0) || (w === 'days' && this.days >= n(b, 'n')) || (w === 'score' && this.score[0] >= n(b, 'n'))) end('win')
    }
  }

  // --- Tarmoq: xona egasi holatni yuboradi, qolganlar shuni ko‘rsatadi
  private items0: (string | null)[] | null = null
  snapshot(full: boolean) {
    const r = (v: number) => Math.round(v * 100) / 100, m = this.map; this.items0 ??= [...m.items]
    return {
      u: this.units.map(u => [u.id, u.def.id, u.team, u.player, r(u.x), r(u.y), r(u.z), r(u.rot), Math.ceil(u.hp), u.max, u.act, r(u.t), r(u.dead), +u.caught, r(u.flash), u.ai, +u.boss] as const),
      t: this.towers.map(t => [t.cell, t.def.id, t.level, r(t.rot), t.spent, r(t.kick)] as const), s: this.shots.map(s => [s.kind, r(s.x), r(s.y), r(s.z), r(s.tx), r(s.ty), r(s.tz), s.speed] as const), b: this.builds.map(b => [b.cell, b.kind, r(b.hp), b.max] as const),
      g: this.gems.map(g => +g.taken).join(''), p: this.players.map(p => [p.bag, Math.ceil(p.food), p.level, p.revive, p.xp, p.rank, p.powers, p.offer, p.combo, r(p.dashCd), r(p.spinCd), p.best, r(p.orbit)] as const), d: this.drops.map(d => [d.kind === 'xp' ? 0 : 1, r(d.x), r(d.y), r(d.z)] as const), v: [this.gold, this.baseHp, r(this.time), this.kills, this.taken, r(this.day), r(this.hideT), ...this.score] as number[], w: this.waves.map(w => [w.n, r(w.timer)] as const), r: this.result,
      i: full ? m.items.map((x, k) => x === this.items0![k] ? -1 : k).filter(k => k >= 0).map(k => [k, m.items[k]] as const) : undefined,
    }
  }
  apply(q: ReturnType<Sim['snapshot']>) {
    const old = new Map(this.units.map(u => [u.id, u]))
    this.units = q.u.flatMap(([id, def, team, player, x, y, z, rot, hp, max, act, t, dead, caught, flash, ai, boss]) => {
      const d = this.chars.get(def); if (!d) return []
      const u = old.get(id) ?? Object.assign(this.unit(d, 0, 1, team, ai), { id, x, y, z, rot }); if (Math.hypot(u.x - x, u.z - z) > 2.5) Object.assign(u, { x, y, z })
      if (u.act !== act || Math.abs(u.t - t) > .35) u.t = t
      return [Object.assign(u, { team, player, hp, max, act, dead, caught: !!caught, flash: Math.max(flash, u.flash), ai, boss: !!boss, net: [x, y, z, rot] })]
    })
    this.players.forEach((p, i) => { p.unit = this.units.find(u => u.player === i) ?? null; const s = q.p[i]; if (s) [p.bag, p.food, p.level, p.revive, p.xp, p.rank, p.powers, p.offer, p.combo, p.dashCd, p.spinCd, p.best, p.orbit] = [...s] as unknown as [Player['bag'], number, number, number, number, number, Player['powers'], PowerId[], number, number, number, number, number] })
    this.drops = q.d.map(([k, x, y, z]) => ({ kind: k ? 'heart' as const : 'xp' as const, x, y, z, vx: 0, vz: 0, t: 1 }))
    this.towers = q.t.flatMap(([cell, id, level, rot, spent, kick]) => { const def = this.assets.get(id); return def ? [{ cell, def, level, rot, spent, kick, cd: 0 }] : [] }); this.builds = q.b.map(([cell, kind, hp, max]) => ({ cell, kind, hp, max }))
    this.shots = q.s.map(([kind, x, y, z, tx, ty, tz, speed]) => ({ kind, x, y, z, tx, ty, tz, speed, target: this.units[0], dmg: 0, team: 0 as const, dead: false }))
    this.gems.forEach((g, i) => (g.taken = q.g[i] === '1')); const [gold, hp, time, kills, taken, day, hideT, a, b] = q.v; Object.assign(this, { gold, baseHp: hp, time, kills, taken, day, hideT, score: [a, b], result: q.r })
    this.waves.forEach((w, i) => { if (q.w[i]) [w.n, w.timer] = q.w[i] })
    this.blocked.fill(0); for (const t of [...this.towers, ...this.builds]) this.blocked[t.cell] = 1
    if (q.i) { this.items0 ??= [...this.map.items]; const items = [...this.items0]; for (const [k, v] of q.i) items[k] = v; if (items.some((v, k) => v !== this.map.items[k])) { this.map.items = items; this.mapDirty = true } }
  }
  /** Mehmon ekranida: ikki xabar orasini silliq to‘ldiradi. */
  glide(dt: number) {
    const k = 1 - Math.exp(-dt * 14)
    for (const u of this.units) { const t = (u as Unit & { net?: number[] }).net; if (t) { u.x += (t[0] - u.x) * k; u.y += (t[1] - u.y) * k; u.z += (t[2] - u.z) * k; u.rot += Math.atan2(Math.sin(t[3] - u.rot), Math.cos(t[3] - u.rot)) * k } u.t += dt * (u.act === 'walk' || u.act === 'run' ? Math.max(.6, u.speed / (u.act === 'run' ? 2.4 : .86) / (u.boss ? 1.6 : 1)) : 1); if (u.dead >= 0) u.dead += dt; u.flash = Math.max(0, u.flash - dt * 6) }
    for (const s of this.shots) { const dx = s.tx - s.x, dy = s.ty - s.y, dz = s.tz - s.z, d = Math.hypot(dx, dy, dz) || 1, q = Math.min(1, s.speed * dt / d); s.x += dx * q; s.y += dy * q; s.z += dz * q }
    for (const p of this.players) { p.dashCd = Math.max(0, p.dashCd - dt); p.spinCd = Math.max(0, p.spinCd - dt); if (p.powers.blades) p.orbit += dt * 3.4 }
    if (!this.result) this.time += dt
  }
}
