import type { AssetDef, AssetKind, Block, CharacterDef, Game, GameMap } from './types'
import { isRanged } from './characters'
import { isMagic } from './assets'
import { charModel } from './models'
import { walkStep } from './walk'
import { field, nearest, gatesOf, GRASS, neighbours, PATH, route, walkable, WATER } from './map'
import { reliefOf } from './relief'
import { DASH_CD, needXp, POWERS, type PowerId } from './powers'
import { ACTS, PROPS, type PropId, advise, BAG, canBuy, ELITES, fullPrice, itemMap, POTION, POTIONS, quote, QUESTS, sellPrice, SKILLS, skillOf, TRICKS, trickOf, type TrickId, tier, total, type EliteId, type IStat, type Quest, type QuestId, type SkillId, USES, type UseId } from './items'
import { traitOf, type TraitId } from './traits'
import { rng, type Rng } from './util'

import { ownItems } from './shops'
import { attrs, canLearn, kitOf, newHero, TEMPOS, TOP, xpNeed, type Hero, type RuneId } from './kit'
import { girth, Lanes, type Fort } from './lanes'
import { Magic } from './spellcast'
import type { Bad, El, Good } from './spells'
export type Act = 'idle' | 'walk' | 'run' | 'attack' | 'shoot' | 'cast' | 'die' | 'cheer' | 'work' | 'sneak'
/** Kim boshqaradi: o‘yinchi, bazaga yuruvchi, dushman izlovchi, qidiruvchi yoki yashirinuvchi. */
export type Ai = 'player' | 'base' | 'hunt' | 'seek' | 'hide' | /** Uch yo‘l jangi: qo‘shin, bot qahramon, o‘rmon maxluqi, minora */ 'lane' | 'champ' | 'wild' | 'fort'
export interface Unit {
  id: number; def: CharacterDef; team: 0 | 1 | 2; ai: Ai; player: number; x: number; y: number; z: number; rot: number; hp: number; max: number; speed: number; dmg: number
  act: Act; t: number; cd: number; slow: number; /** Muz tekkanda qolgan tezlik ulushi */ chill: number; flash: number; dead: number; ox: number; oz: number; wave: WaveRun | null; busy: number
  /** Yashirinuvchi: tutilganmi. Bot uchun: qayerga ketyapti */
  caught: boolean; goal: number; nav: Int16Array | null; think: number; home: number
  /** Itarilish tezligi, boshliqmi, sapchish vaqti va yo‘nalishi */
  kx: number; kz: number; boss: boolean; dash: number; dx: number; dz: number; /** Zarbadan keyingi qisqa himoya */ safe: number
  /** Qotib turish vaqti, qafasdan chiqarilishi (0..1) */ hold: number; free: number; elite: EliteId | ''; /** Yonayotgan bo‘lsa: soniyasiga zarar, qolgan vaqti, kim yoqqan */ burn: number; burnT: number; burnBy: Unit | null
  /** Uch yo‘l jangi (lanes.ts): yo‘li, navbatdagi burilishi, nishoni, bot holati */ lane: number; way: number; prey: Unit | null; flee: boolean; skill: number; age: number; line: boolean; fort?: Fort
  /** Tug‘ma hususiyati va uning hisoblari: necha zarba oldi, oxirgi nishoni, unga ketma-ket zarbalari, oxirgi urgan vaqti */ trait: TraitId; hits: number; foe: number; row: number; last: number; risen: boolean; /** Mahoratdan qolgan vaqtinchalik kuchlar (soniya) */ buff: Record<'guard' | 'rally' | 'rage' | /** ko‘rinmaslik, ikki karra zarba, tez yurish, tiklanish */ 'hide' | 'dbl' | 'fast' | 'mend' | /** shifo va mana shishasi, to‘liq himoya */ 'drink' | 'brew' | 'pure' | 'cloak' | 'mirror' | 'lust' | 'shock' | Good | Bad, number>; /** Zarar yutadigan qalqon qoldig‘i, atrofdagi sheriklar ta’siri [zirh, jon, sekinlik, sehrdan himoya], qo‘rqitgan yoki o‘ziga jalb qilgan qahramon */ shell: number; au: number[]; hexBy: Unit | null; /** Eritma vaqti va mahorat e’lon qilingan payt */ thin: number; told: number; /** Qotib qolish va mahorat taqiqi (soniya) */ stun: number; mute: number; /** Chaqirilgan yordamchining qolgan umri, 0 – cheksiz */ life: number; /** Uch yo‘l jangida qahramon: mahoratlar, mana, daraja (kit.ts) */ kit?: Hero; /** Qo‘shin turi: 0 piyoda, 1 kamonchi, 2 arava; maxluq uyasining darajasi */ kind: number; /** Kazarma qulaganidan kuchaygan: 1 yoki 2 */ super: number
}
export type Res = 'wood' | 'stone' | 'food'
export interface Player { name: string; side: 0 | 1; unit: Unit | null; input: { x: number; z: number }; bag: Record<Res, number>; food: number; level: number; revive: number; /** Zarbalar sanog‘i va Shiddat to‘plami */ blows: number; rush: number; rushT: number; /** Qahramonini tanlab bo‘lgan */ picked: boolean; gone: boolean
  /** Uchqun, daraja, tanlangan kuchlar va hozir taklif qilingan uchtasi */
  xp: number; rank: number; powers: Partial<Record<PowerId, number>>; offer: PowerId[]; offerT: number
  combo: number; comboT: number; best: number; chain: number; chainT: number; dashCd: number; spinCd: number; orbit: number; /** Hiylalarining qolgan vaqti */ eff: Partial<Record<TrickId, number>>
  /** Do‘kon: o‘z hamyoni (minorasiz o‘yinda), buyumlari, ularning yig‘indisi, shishalari va oxirgi topgan narsasi */
  purse: number; items: string[]; st: Partial<Record<IStat, number>>; potions: number; got: string; gotN: number; quest: Quest | null; questT: number; questN: number; auraT: number; /** Uyga qaytish: qolgan soniya va qayta tayyor bo‘lishi */ recall: number; homeCd: number; /** Qayerga ko‘chadi (bino katagi), −1 – uyga */ toFort: number; /** Aniq nishon (jonzot raqami), −1 – yo‘q; hitT: "Zarba" tugmasi bosilgandan qolgan vaqt; auto: to‘xtab turganda o‘zi uradi */ want: number; hitT: number; auto: boolean; buyCd: number; /** Uch yo‘l do‘koni: sarflanadiganlar soni, bosiladigan buyumlarning tayyor bo‘lishi, yo‘ldagi xaridlar */ stock: Record<UseId, number>; useCd: Record<string, number>; pures: number; /** Mahoratdan keyingi kuchli zarba tayyor (Sehrli tig‘) */ edge?: boolean; mail: Mail[] }
/** Yetkazuvchidagi xarid. need: yetib kelganda sumkadan qo‘shilib ketadigan qismlar */
export interface Mail { id: string; need: string[]; t: number; all: number }
export interface Drop { kind: 'xp' | 'heart' | 'box' | 'rune'; rune?: RuneId; /** Sandiq ichidagi buyum bosqichi */ tier?: number; x: number; y: number; z: number; vx: number; vz: number; t: number }
/** Minora kimni birinchi uradi. */
export const AIMS = [{ id: 'first', name: 'Oldindagi' }, { id: 'strong', name: 'Kuchlisi' }, { id: 'weak', name: 'Zaifi' }, { id: 'near', name: 'Yaqini' }] as const
export type AimId = (typeof AIMS)[number]['id']
export interface Tower { aim: AimId; kills: number; cell: number; def: AssetDef; level: number; cd: number; rot: number; spent: number; kick: number; hp: number; max: number; flash: number }
export interface Shot { kind: 'arrow' | 'cannon' | 'ice' | 'magic'; x: number; y: number; z: number; target: Unit; tx: number; ty: number; tz: number; speed: number; dmg: number; team: 0 | 1 | 2; dead: boolean; from?: Unit; tower?: Tower; /** Ko‘rinish kattaligi: minora o‘qi yirik uchadi */ size?: number; magic?: boolean; splash?: number; chill?: number; /** Nishonga yetganda ishlaydi: mahorat o‘qi */ done?: () => void; /** Oddiy zarba: buyum xususiyatlari shunga bog‘lanadi */ basic?: boolean }
/** Yashirinish o‘yinidagi mash’al: near – yonidagi katak, k – qancha yongani. */
export interface Lamp { cell: number; near: number; x: number; y: number; z: number; k: number; lit: boolean }
export interface Gem { cell: number; x: number; y: number; z: number; taken: boolean }
export interface Build { cell: number; kind: 'wall' | 'fire'; hp: number; max: number }
export type FxType = 'gold' | 'loot' | 'buy' | 'miss' | 'nova' | 'quake' | 'heal' | 'burn' | 'quest' | 'level' | 'power' | 'boss' | 'dash' | 'spin' | 'heart' | 'xp' | 'hit' | 'boom' | 'die' | 'coin' | 'build' | 'base' | 'chop' | 'pick' | 'found' | 'eat' | 'shoot' | 'swing' | 'wave' | 'ruin' | 'lamp' | 'curse' | 'cast'
export type Fx = { type: FxType; x: number; y: number; z: number; color?: string; /** Zarar miqdori, ikki karra zarba, burilish, radius va kimniki */ n?: number; crit?: boolean; r?: number; s?: number; by?: number; /** Mahorat ishlatgan qahramon, uning jamoasi, mahorat o‘rni va tayyorlanish vaqti */ id?: number; team?: number; i?: number; t?: number } | { type: 'warn'; x: number; y: number; z: number; s: number; t: number } | { type: 'bolt'; x: number; y: number; z: number; x2: number; y2: number; z2: number; color?: string } | /** Mahorat maydoni va yelpig‘ichi */ { type: 'zone'; x: number; y: number; z: number; s: number; el: El; by: number; color: string } | { type: 'cone'; x: number; y: number; z: number; r: number; s: number; color: string }
export type Cmd = { t: 'build'; c: number; id: string } | { t: 'up' | 'sell' | 'fix'; c: number } | { t: 'aim'; c: number; id: AimId } | { t: 'eat' } | { t: 'next' } | { t: 'dash' } | { t: 'home'; c?: number } | { t: 'cast'; i: number; x?: number; z?: number } | { t: 'learn'; i: number } | { t: 'want'; id: number } | { t: 'hit' } | { t: 'auto'; on: boolean } | { t: 'rebuy' } | { t: 'glyph' } | { t: 'spin' } | { t: 'buy'; id: string } | { t: 'drop'; i: number } | { t: 'potion' } | { t: 'sip'; id?: UseId } | { t: 'use'; i: number; x?: number; z?: number } | { t: 'pick'; i: number } | { t: 'weapon' } | { t: 'hero'; id: string } | { t: 'make'; k: Build['kind'] }
interface WaveRun { block: Block; n: number; timer: number; queue: CharacterDef[]; gap: number; left: number; open: boolean; /** Keyingi to‘lqinda kimlar keladi */ plan: CharacterDef[]; rare: number }
export interface Seat { name: string; side?: 0 | 1; char?: string }
export interface SimOptions { seed?: number; stress?: number; seats?: Seat[]; /** Qahramonlar jang ochilgach tanlanadi (uch yo‘l) */ draft?: boolean }
export const MAX_WEAPON = 5, CONE = .95
/** Nishon kerak bo‘lgan mahoratlar masofasi va botlar ogohlantiradigan doira radiusi. */
export const FAR: Partial<Record<SkillId, number>> = { volley: 7, storm: 7, meteor: 7, bomb: 6, fan: 4.4, shade: 5.5, hook: 5.6, stun: 5, root: 5.5, rain: 6.5, wave: 5 }
export const AREA: Partial<Record<SkillId, number>> = { spin: 2.1, nova: 2.8, quake: 2.4, guard: 1.9, drain: 2.7, mute: 3, root: 1.6, rain: 2.1 }
/** Yerga qaratsa bo‘ladigan mahoratlar: nishon bo‘lmasa ham ishlaydi */
export const SPOT = new Set<SkillId>(['volley', 'meteor', 'bomb', 'root', 'rain', 'wave', 'fan', 'slash', 'blink'])
const n = (b: Block, k: string) => Number(b.p[k]), NODE: Partial<Record<AssetKind, Res>> = { tree: 'wood', rock: 'stone', crystal: 'stone', bush: 'food' }

/**
 * O‘yin qoidalarini yurituvchi. Janrni bilmaydi: qaysi bloklar borligiga qarab ishlaydi.
 * Grafikaga va tarmoqqa bog‘liq emas, shuning uchun alohida sinaladi.
 */
export class Sim {
  private starts: number[]; /** Yurib yetsa bo‘ladigan joylar: daraxtlar ortidagi yopiq bo‘shliqqa hech narsa qurilmaydi */ private near: Int16Array | null = null; hard: { hp: number; dmg: number }
  units: Unit[] = []; players: Player[] = []; towers: Tower[] = []; shots: Shot[] = []; gems: Gem[] = []; lamps: Lamp[] = []; /** La’nat o‘yini: egasi qafasga tushishiga qolgan vaqt */ fuse = 0; builds: Build[] = []; drops: Drop[] = []; fx: Fx[] = []
  readonly magic = new Magic(this); lanes: Lanes | null = null; gold = 0; baseHp = 0; baseMax = 0; time = 0; kills = 0; taken = 0; score: [number, number] = [0, 0]
  /** Natija 0-tomon (o‘yin egasi) uchun. 1-tomondagi o‘yinchiga teskarisi. */
  result: 'win' | 'lose' | null = null; day = 1; hideT = 0
  waves: WaveRun[] = []; map: GameMap; blocked: Uint8Array; mapDirty = false; towerSet: AssetDef[] = []; readonly lib: ReturnType<typeof itemMap>
  has: Partial<Record<Block['type'], Block>> = {}
  r: Rng; private uid = 1; private toBase: Int16Array; private toTeam: [Int16Array, Int16Array]; private thru: Int16Array; private drawn = false; private aimT = 0
  private later: { t: number; fn: () => void }[] = []; private pool: Map<WaveRun, CharacterDef[]>
  private nodes = new Map<number, number>(); private regrow: { cell: number; id: string; t: number }[] = []; private fell = false

  private chars: Map<string, CharacterDef>
  constructor(public game: Game, chars: Map<string, CharacterDef>, private assets: Map<string, AssetDef>, private opt: SimOptions = {}) {
    this.chars = new Map(chars); this.r = rng(opt.seed ?? 1); this.lib = itemMap(game); if (game.blocks.some(b => b.type === 'lanes')) for (const c of game.characters) for (const i of ownItems(c.id)) this.lib.set(i.id, i); const m = this.map = game.map, N = m.w * m.h; this.starts = gatesOf(m); this.hard = game.hard ?? { hp: 1, dmg: 1 }
    this.blocked = new Uint8Array(N); const ends = [m.spawn, m.base, ...this.starts].filter(c => c >= 0); this.near = ends.length ? field(m, ends, false) : null; const rt = route(m); this.toBase = rt.field; this.drawn = rt.drawn; this.toTeam = [new Int16Array(N).fill(-1), new Int16Array(N).fill(-1)]; this.thru = this.toTeam[0]
    for (const b of game.blocks) { if (b.type === 'powers' && game.blocks.some(x => x.type === 'lanes')) continue; this.has[b.type] ??= b; if (b.type === 'waves') this.waves.push({ block: b, n: 0, timer: n(b, 'first'), queue: [], gap: 0, left: 0, open: false, plan: [], rare: 0 }) }
    this.pool = new Map(this.waves.map(w => [w, this.defs(w.block, 'chars')])); for (const w of this.waves) this.compose(w)
    const { hero, towers, gold, base, gems, seek, lanes, bag } = this.has, team: Block | undefined = this.has.team ?? lanes
    if (towers) this.towerSet = (towers.p.set as string[]).map(i => assets.get(i)).filter(a => !!a?.tower) as AssetDef[]
    if (gold) this.gold = n(gold, 'start')
    if (base) this.baseHp = this.baseMax = n(base, 'hp')
    const seats = opt.stress ? [] : opt.seats ?? [{ name: '' }], hiderSide: 0 | 1 = seek?.p.role === 'seek' ? 1 : 0
    for (const [i, s] of seats.entries()) {
      const side = seek || team ? s.side ?? 0 : 0, start = n(bag ?? { id: '', type: 'bag', p: { start: 0 } }, 'start')
      const p: Player = { name: s.name, side, unit: null, input: { x: 0, z: 0 }, bag: { wood: start, stone: start, food: start }, food: 100, level: 1, revive: 0, gone: false, xp: 0, rank: 0, powers: {}, offer: [], offerT: 0, combo: 0, comboT: 0, best: 0, chain: 0, chainT: 0, dashCd: 0, spinCd: 0, orbit: 0, eff: {}, purse: this.has.shop ? n(this.has.shop, 'start') : 0, items: [], st: {}, potions: this.has.shop ? 1 : 0, got: '', gotN: 0, quest: null, questT: 14, questN: 0, auraT: 0, recall: 0, homeCd: 0, toFort: -1, want: -1, hitT: 0, auto: true, buyCd: 0, picked: !opt.draft, stock: { heal: 1, mana: 0, tp: 1, ward: 0, bird: 0 }, useCd: {}, blows: 0, rush: 0, rushT: 0, pures: 0, mail: [] }; this.players.push(p)
      const role = seek ? (side === hiderSide ? 'hider' : 'seeker') : '', d = (s.char && chars.get(s.char)) || (role === 'seeker' ? this.defs(seek!, 'seeker')[0] : undefined) || (hero && chars.get(hero.p.char as string)) || (seek ? this.defs(seek, role === 'seeker' ? 'seeker' : 'hiders')[0] : team ? this.defs(team, side ? 'red' : 'blue')[0] : undefined)
      if (!d || !(hero || seek || team) || m.spawn < 0) continue
      const from = (role === 'seeker' || (team && side === 1)) && m.start >= 0 ? m.start : m.spawn
      const u = p.unit = this.unit(d, this.around(from, i), 1, side, 'player'); u.player = i; u.home = from; if (lanes) u.kit = newHero(); this.units.push(u)
      if (role === 'seeker') u.speed *= 1 + n(seek!, 'fast') / 100
    }
    if (this.pass) this.fuse = n(seek!, 'fuse')
    if (this.has.lamps && seek && !opt.stress) this.setLamps(n(this.has.lamps, 'all'))
    if (seek && !opt.stress) {
      this.hideT = n(seek, 'wait'); const cnt = (side: number) => this.players.filter(p => p.side === side && p.unit).length
      const H = this.defs(seek, 'hiders'), S = this.defs(seek, 'seeker')
      for (let i = cnt(hiderSide); i < n(seek, 'nh') && H.length; i++) this.units.push(this.unit(H[i % H.length], this.around(m.spawn, i), 1, hiderSide, 'hide'))
      for (let i = cnt(1 - hiderSide); i < n(seek, 'ns') && S.length; i++) { const u = this.unit(S[i % S.length], this.around(m.start, i), 1, (1 - hiderSide) as 0 | 1, 'seek'); u.speed *= 1 + n(seek, 'fast') / 100; this.units.push(u) }
    }
    // La’nat o‘yinida hamma bir xil tez: kim qo‘lga tushishi personajga emas, o‘yinchiga bog‘liq
    if (this.pass) for (const u of this.units) this.curse(u, this.isSeeker(u))
    if (lanes && !opt.stress) { this.lanes = new Lanes(this, lanes, k => this.defs(lanes, k), assets); const k = this.lanes.T.price; if (k !== 1) for (const [id, d] of this.lib) this.lib.set(id, { ...d, price: Math.round(d.price * k / 5) * 5 }); for (const p of this.players) p.purse = Math.round(p.purse * k) }
    if (team && !lanes && !opt.stress) for (const side of [0, 1] as const) { const D = this.defs(team, side ? 'red' : 'blue'), have = this.players.filter(p => p.side === side && p.unit).length; for (let i = have; i < n(team, 'size') + (side ? Number(team.p.plus ?? 0) : 0) && D.length; i++) { const u = this.unit(D[i % D.length], this.around(side ? m.start : m.spawn, i), 1, side, 'hunt'); u.home = side ? m.start : m.spawn; this.units.push(u) } }
    if (gems && m.spawn >= 0) {
      const f = field(m, m.spawn, false), cells = [...f.keys()].filter(i => f[i] > 2 && i !== m.start && i !== m.base)
      for (let i = 0; i < n(gems, 'n') && cells.length; i++) { const c = cells.splice(Math.floor(this.r() * cells.length), 1)[0]; this.gems.push({ cell: c, ...this.center(c), taken: false }) }
    }
    this.aim()
  }
  /** Qiyinlik kuchaytiradigan tomon: o‘yinchilarning hammasi 1-tomonda bo‘lsa, raqib 0-tomon. */
  get tough(): 0 | 1 { return this.lanes && this.players.length && this.players.every(p => p.side === 1) ? 0 : 1 }
  addDef(d: CharacterDef) { this.chars.set(d.id, this.chars.get(d.id) ?? d); return d }
  wait(t: number, fn: () => void) { this.later.push({ t, fn }) }
  /** Ikki jangchi orasida devor yo‘qmi. */
  straight(u: Unit, t: { x: number; z: number }) { const dx = t.x - u.x, dz = t.z - u.z, d = Math.hypot(dx, dz) || 1; return this.clear(u.x, u.z, dx / d, dz / d, d) >= d - .3 }
  private defs(b: Block, k: string) { const v = b.p[k]; return (Array.isArray(v) ? v : [v as string]).map(c => this.chars.get(c)).filter(c => !!c) as CharacterDef[] }
  /** Bitta joydan chiqadiganlar ustma-ust tushmasin: i-chi eng yaqin ochiq katak. */
  around(c: number, i: number) { if (c < 0) return Math.max(0, this.map.spawn); const a = nearest(this.map, c, i + 1); return a[Math.min(i, a.length - 1)] ?? c }
  groundAt(x: number, z: number) { return reliefOf(this.map).at(x, z) }
  center(c: number) { const x = c % this.map.w + .5, z = ((c / this.map.w) | 0) + .5; return { x, y: this.groundAt(x, z), z } }
  cellAt(x: number, z: number) { const X = Math.floor(x), Z = Math.floor(z); return X < 0 || Z < 0 || X >= this.map.w || Z >= this.map.h ? -1 : Z * this.map.w + X }
  unit(def: CharacterDef, cell: number, k: number, team: 0 | 1 | 2, ai: Ai): Unit {
    const foe = team === 1 && ai !== 'player' && !this.opt.stress && !this.has.seek && !this.has.lanes, hp = Math.round(def.stats.hp * k * (foe ? this.hard.hp : 1))
    return { id: this.uid++, def, team, ai, player: -1, ...this.center(cell), rot: Math.PI / 4, hp, max: hp, speed: def.stats.speed, dmg: def.stats.damage * (foe ? this.hard.dmg : 1), act: 'idle', t: this.r() * 2, cd: .4, slow: 0, chill: .5, flash: 0, dead: -1, ox: (this.r() - .5) * .5, oz: (this.r() - .5) * .5, wave: null, busy: 0, caught: false, goal: -1, nav: null, think: this.r() * .3, home: cell, kx: 0, kz: 0, boss: false, dash: 0, dx: 0, dz: 0, safe: 0, hold: 0, free: 0, elite: '', burn: 0, burnT: 0, burnBy: null, lane: 0, way: 1, prey: null, flee: false, skill: 4, age: 0, line: false, trait: this.has.seek ? 'none' : traitOf(def), hits: 0, foe: 0, row: 0, last: traitOf(def) === 'siphon' ? 0 : -9, risen: false, buff: { guard: 0, rally: 0, rage: 0, hide: 0, dbl: 0, fast: 0, mend: 0, drink: 0, brew: 0, pure: 0, cloak: 0, mirror: 0, lust: 0, shock: 0, shell: 0, quick: 0, grow: 0, undying: 0, invert: 0, reborn: 0, root: 0, blind: 0, weak: 0, mark: 0, fear: 0, taunt: 0, disarm: 0 }, shell: 0, au: [0, 0, 0, 0], hexBy: null, thin: 0, told: -1, stun: 0, mute: 0, life: 0, kind: 0, super: 0 }
  }
  get hero() { return this.players[0]?.unit ?? null }
  get enemies() { const h = this.lanes && this.hero; let k = 0; for (const u of this.units) if (u.team !== 0 && u.dead < 0 && (!h || Math.hypot(u.x - h.x, u.z - h.z) < 7)) k++; return k }
  get waveInfo() { const w = this.waves[0]; return w ? { n: w.n, of: n(w.block, 'count'), next: w.n < n(w.block, 'count') && (w.block.p.when !== 'night' || this.day < .5) ? Math.max(0, w.timer) : -1 } : null }
  get days() { const b = this.has.night; return b ? Math.floor(this.time / (2 * n(b, 'len'))) : 0 }
  /** Hali topilmagan yashirinuvchilar */
  get hidden() { return this.units.filter(u => this.isHider(u) && !u.caught).length }
  get hiderSide(): 0 | 1 { return this.has.seek?.p.role === 'seek' ? 1 : 0 }
  isHider(u: Unit) { return !!this.has.seek && (u.team === this.hiderSide || u.caught) }
  isSeeker(u: Unit) { return !!this.has.seek && u.team !== this.hiderSide && !u.caught }
  /** Topilgan odam nima bo‘ladi: 'pass' – la’nat o‘yini, 'save' – do‘sti qutqara oladi */
  get pass() { return this.has.seek?.p.then === 'pass' }
  get save() { return this.has.seek?.p.then === 'save' }
  /** La’nat o‘yinida hali qafasga tushmaganlar */
  get standing() { return this.units.filter(u => !u.caught).length }
  get lit() { return this.lamps.filter(l => l.lit).length }
  get seeRange() { return this.has.seek ? n(this.has.seek, 'see') : 0 }

  command(pi: number, c: Cmd): boolean {
    const p = this.players[pi]; if (this.result || !p) return false
    switch (c.t) {
      case 'build': { const d = this.towerSet.find(a => a.id === c.id); return !!d && p.side === 0 && this.build(c.c, d) }
      case 'up': case 'sell': case 'fix': { const t = this.towerAt(c.c); if (!t || p.side !== 0) return false; if (c.t === 'up') return this.upgrade(t); if (c.t === 'fix') return this.repair(t); this.sell(t); return true }
      case 'aim': { const t = this.towerAt(c.c); if (!t || p.side !== 0) return false; t.aim = c.id; return true }
      case 'eat': { if (!this.has.hunger || p.bag.food < 1 || p.food >= 100 || !p.unit || p.unit.dead >= 0) return false; p.bag.food--; p.food = Math.min(100, p.food + n(this.has.hunger, 'gives')); this.emit('eat', p.unit); return true }
      case 'hero': return this.choose(p, c.id)
      case 'weapon': { const k = this.weaponCost(p); if (k < 0 || p.bag.stone < k || !p.unit) return false; p.bag.stone -= k; p.level++; this.tune(p); this.emit('build', p.unit); return true }
      case 'make': return this.make(p, c.k)
      case 'pick': return this.pick(p, c.i)
      case 'dash': { const u = p.unit; if (!u || this.lanes || u.dead >= 0 || u.caught || p.dashCd > 0 || this.has.seek) return false; const l = Math.hypot(p.input.x, p.input.z); u.dx = l > .15 ? p.input.x / l : Math.sin(u.rot); u.dz = l > .15 ? p.input.z / l : Math.cos(u.rot); u.rot = Math.atan2(u.dx, u.dz); u.dash = .2; u.busy = 0; p.dashCd = DASH_CD; this.emit('dash', u, .1, undefined, { r: u.rot }); return true }
      case 'home': { const u = p.unit; if (!u || u.dead >= 0 || !this.lanes || (p.recall <= 0 && (p.homeCd > 0 || !this.canTp(p)))) return false; if (c.c !== undefined) { const f = this.lanes.near(u.team, c.c); if (!f) return false; p.toFort = f.fort?.cell ?? this.cellAt(f.x, f.z); if (p.recall <= 0) p.recall = 3; return true } p.toFort = -1; p.recall = p.recall > 0 ? 0 : 3; return true }
      case 'cast': { const u = p.unit; return !!u?.kit && this.castKit(u, c.i, c.x !== undefined && c.z !== undefined ? { x: c.x, z: c.z } : undefined) }
      case 'learn': return !!p.unit?.kit && this.learn(p.unit, c.i)
      case 'want': p.want = c.id; return true
      case 'hit': p.hitT = .6; return true
      case 'auto': p.auto = c.on; return true
      case 'glyph': return !!this.lanes?.shield(p.side)
      case 'rebuy': { const u = p.unit, k = this.rebuyCost(p); if (!u?.kit || u.dead < 0 || p.buyCd > 0 || p.purse < k) return false; p.purse -= k; p.buyCd = this.lanes!.T.buyCd; p.revive = 0; return true }
      case 'spin': return this.skill(p)
      case 'use': return !!this.lanes && this.useItem(p, c.i, c.x === undefined || c.z === undefined ? undefined : { x: c.x, z: c.z })
      case 'buy': case 'drop': case 'potion': case 'sip': return this.lanes ? this.barter(p, c) : this.trade(p, c)
      case 'next': for (const w of this.waves) if (w.n < n(w.block, 'count') && !w.queue.length) { if (this.has.gold) this.gold += this.early; w.timer = 0 } return true
    }
  }
  /** Uch yo‘lda qahramon jang ichida tanlanadi. Shu qahramonni bot olgan bo‘lsa, ular almashadi. */
  private choose(p: Player, id: string) {
    const d = this.chars.get(id), u = p.unit; if (!this.lanes || p.picked || !d || !u || id.startsWith('fort-')) return false; p.picked = true; if (d.id === u.def.id) return true
    const swap = (o: Unit, def: CharacterDef) => { const q = Object.assign(this.unit(def, o.home, 1, o.team, o.ai), { player: o.player, home: o.home, lane: o.lane, way: o.way, x: o.x, y: o.y, z: o.z, rot: o.rot, kit: newHero() }); this.units[this.units.indexOf(o)] = q; if (o.player < 0) this.lanes!.study(q); this.fit(q); q.hp = q.max; q.kit!.mp = q.kit!.mmax; return q }
    const bot = this.units.find(o => o.ai === 'champ' && o.team === u.team && o.def.id === d.id); if (bot) swap(bot, u.def); p.unit = swap(u, d); this.emit('build', p.unit); return true
  }
  // --- Do‘kon va buyumlar
  /** Minorali o‘yinda umumiy oltin, bo‘lmasa har kimning o‘z hamyoni. */
  cash(p: Player) { return this.has.gold ? this.gold : p.purse }
  private earn(p: Player | null, k: number) { k = Math.round(k * (1 + (p?.st.gold ?? 0) / 100)); if (this.has.gold) this.gold += k; else if (p) p.purse += k }
  private trade(p: Player, c: Cmd): boolean {
    const shop = this.has.shop, u = p.unit; if (!shop || !u) return false
    const pay = (k: number) => { if (this.cash(p) < k) return false; if (this.has.gold) this.gold -= k; else p.purse -= k; return true }
    if (c.t === 'buy') { if (canBuy(this.lib, p.items, c.id, this.cash(p))) return false; const q = quote(this.lib, p.items, c.id); pay(q.pay); p.items = [...p.items.filter((_, i) => !q.use.includes(i)), c.id]; this.wear(p); this.emit('buy', u, .2, undefined, { by: u.player, n: tier(this.lib, c.id) }); return true }
    if (c.t === 'drop') { const id = p.items[c.i]; if (!id) return false; p.items = p.items.filter((_, i) => i !== c.i); if (this.has.gold) this.gold += sellPrice(this.lib, id); else p.purse += sellPrice(this.lib, id); this.wear(p); return true }
    if (c.t === 'potion') { if (p.potions >= POTIONS || !pay(POTION.price)) return false; p.potions++; return true }
    if (p.potions < 1 || u.dead >= 0 || u.hp >= u.max) return false; p.potions--; u.hp = Math.min(u.max, u.hp + u.max * POTION.heal); this.emit('heal', u, .2, undefined, { by: u.player, s: .8 }); return true
  }
  // --- Uch yo‘l do‘koni uyda. Uzoqdan faqat kuryer qush bilan olinadi
  private flies(p: Player) { return p.items.some(i => this.lib.get(i)?.act === 'kochish') }
  canTp(p: Player) { return this.flies(p) || p.stock.tp > 0 }
  /** Do‘kon yonida (qo‘rg‘onda) yoki yiqilib yotganda xarid darrov qo‘lga tegadi. */
  atShop(p: Player) { const u = p.unit; if (!u) return false; if (u.dead >= 0) return true; const q = this.center(u.home); return Math.hypot(q.x - u.x, q.z - u.z) < 6.5 * Math.max(1, this.lanes ? Math.max(this.map.w, this.map.h) / 64 : 1) }
  /** Hozir xarid qila oladimi. */
  canShop(p: Player) { return p.stock.bird > 0 || this.atShop(p) }
  /** Sumkadagi va yo‘ldagi buyumlar birga: narx shunga qarab hisoblanadi. */
  owned(p: Player) { const bag = [...p.items]; for (const m of p.mail) for (const q of m.need) { const k = bag.indexOf(q); if (k >= 0) bag.splice(k, 1) } const mail = p.mail.filter(m => !this.lib.get(m.id)?.use); return { bag, mail, list: [...bag, ...mail.map(m => m.id)] } }
  /** Necha soniyada keladi: 0 – darrov. */
  trip(p: Player, id: string) { const o = this.owned(p), q = quote(this.lib, o.list, id), late = Math.max(0, ...q.use.filter(i => i >= o.bag.length).map(i => o.mail[i - o.bag.length].t)), u = p.unit!, h = this.center(u.home); return Math.max(late, (this.atShop(p) ? 0 : 2 + Math.hypot(u.x - h.x, u.z - h.z) / 5.5)) }
  private barter(p: Player, c: Cmd): boolean {
    const u = p.unit, Z = this.lanes!; if (!u || !this.has.shop || ((c.t === 'buy' || c.t === 'drop') && !this.canShop(p))) return false
    if (c.t === 'buy') {
      const d = this.lib.get(c.id), o = this.owned(p); if (!d || (d.hero && d.hero !== u.def.id) || canBuy(this.lib, o.list, c.id, p.purse)) return false; if (d.use && p.stock[d.use] + p.mail.filter(m => m.id === c.id).length >= USES[d.use].max) return false
      const t = this.trip(p, c.id), q = quote(this.lib, o.list, c.id), need = q.use.filter(i => i < o.bag.length).map(i => o.bag[i]), via = q.use.filter(i => i >= o.bag.length).map(i => o.mail[i - o.bag.length]); p.purse -= q.pay; p.mail = p.mail.filter(m => !via.includes(m)); const m: Mail = { id: c.id, need: [...need, ...via.flatMap(v => v.need)], t, all: Math.max(.1, t) }
      if (t <= 0) this.hand(p, m); else p.mail.push(m); this.emit('buy', u, .2, undefined, { by: u.player, n: tier(this.lib, c.id) }); return true
    }
    if (c.t === 'drop') { const id = p.items[c.i]; if (!id || !this.owned(p).bag.includes(id)) return false; p.items = p.items.filter((_, i) => i !== c.i); p.purse += sellPrice(this.lib, id); this.wear(p); return true }
    if (c.t !== 'sip') return false; const id = c.id ?? 'heal', h = u.kit!; if (p.stock[id] < 1 || u.dead >= 0) return false
    if (id === 'heal') { if (u.hp >= u.max || u.buff.drink > 0) return false; u.buff.drink = 8; this.emit('heal', u, .2, undefined, { by: u.player, s: .8 }) } else if (id === 'mana') { if (h.mp >= h.mmax || u.buff.brew > 0) return false; u.buff.brew = 12; this.emit('heal', u, .2, '#8fc0ff', { by: u.player, s: .8 }) } else if (id === 'ward') { if (!Z.ward(u)) return false; this.emit('build', u) } else return false
    p.stock[id]--; return true
  }
  /** Xarid qo‘lga tegdi: qismlari sumkadan chiqib, tayyor buyum o‘rniga tushadi. */
  private hand(p: Player, m: Mail) { const d = this.lib.get(m.id); if (!d) return; if (d.use) { p.stock[d.use]++; return } const bag = [...p.items]; let at = -1; for (const q of m.need) { const k = bag.indexOf(q); if (k >= 0) { bag.splice(k, 1); if (at < 0) at = k } } bag.splice(at < 0 ? bag.length : at, 0, m.id); p.items = bag; this.wear(p) }
  private post(p: Player, dt: number) {
    for (const k in p.useCd) if (p.useCd[k] > 0) p.useCd[k] -= dt; if (!p.mail.length) return
    const ready: Mail[] = []; p.mail = p.mail.filter(m => { if ((m.t -= dt) > 0) return true; ready.push(m); return false }); for (const m of ready) { this.hand(p, m); if (p.unit) this.emit('loot', p.unit, .3, '#c4dd84', { by: p.unit.player }); p.got = 'mail:' + m.id; p.gotN++ }
  }
  /** Sumkadagi bosiladigan buyum. at – ko‘rsatilgan joy. */
  private useItem(p: Player, i: number, at?: { x: number; z: number }): boolean {
    const u = p.unit, id = p.items[i], a = this.lib.get(id ?? '')?.act; if (!u?.kit || !a || u.dead >= 0 || (u.stun > 0 && a !== 'toliq') || p.useCd[id] > 0) return false; const A = ACTS[a], T = this.lanes!.T
    if (a === 'kochish') return false
    if (a === 'itar') { u.buff.root = 0; u.dx = Math.sin(u.rot); u.dz = Math.cos(u.rot); u.dash = this.clear(u.x, u.z, u.dx, u.dz, 4) / 10.5; this.emit('dash', u, .1, undefined, { r: u.rot }) }
    else if (a === 'girdob') { u.safe = u.stun = 2; u.slow = u.burnT = 0; this.emit('spin', u, .3, undefined, { s: 1.6, by: u.player }) }
    else if (a === 'tez') { u.buff.fast = Math.max(u.buff.fast, 4); this.emit('dash', u, .1, undefined, { r: u.rot }) }
    else if (a === 'toliq') { u.buff.pure = Math.max(4, 8 - p.pures++); u.stun = u.mute = u.slow = u.burnT = 0; this.emit('power', u, .2, '#ffd98a', { by: u.player }) }
    else if (a === 'oltin') { let t: Unit | null = null, bd = 4.5; for (const e of this.units) if (e.dead < 0 && !e.boss && !e.life && (e.ai === 'lane' ? e.team === 1 - u.team : e.ai === 'wild' && e.kind < 3) && this.lanes!.seen(u.team, e)) { const d = Math.hypot(e.x - u.x, e.z - u.z); if (d < bd) { bd = d; t = e } } if (!t) return false; const k = Math.round(190 * T.gold), xp = this.lanes!.pay(t, u).xp; this.fx.push({ type: 'bolt', x: u.x, y: u.y + .8, z: u.z, x2: t.x, y2: t.y + .4, z2: t.z }); this.emit('gold', t, .9, undefined, { n: k, by: u.player }); this.earn(p, k); this.study(u, xp * 2 * T.xp); u.kit.hits++; this.fall(t, null, null) }
    else if (a === 'manalar' || a === 'saf' || a === 'parda') for (const e of this.units) { if (e.team !== u.team || e.dead >= 0 || e.fort || Math.hypot(e.x - u.x, e.z - u.z) > 5) continue; if (a === 'manalar') { if (e.kit) e.kit.mp = Math.min(e.kit.mmax, e.kit.mp + 120); else continue } else if (a === 'saf') e.buff.guard = Math.max(e.buff.guard, 3); else e.buff.cloak = 8; this.emit('power', e, .2, a === 'manalar' ? '#7fb0ea' : a === 'saf' ? '#dfe9c4' : '#c9a0ff', { by: u.player }) }
    else if (a === 'qasos' || a === 'chanqoq' || a === 'qalqon') { const k = ({ qasos: ['mirror', 4.5, '#f0a060'], chanqoq: ['lust', 5, '#ff5a4a'], qalqon: ['shock', 8, '#fff3a0'] } as const)[a]; u.buff[k[0]] = k[1]; this.emit('power', u, .2, k[2], { by: u.player }) }
    else if (a === 'yangila') { u.kit.cd = u.kit.cd.map(() => 0); this.emit('level', u, .2, '#8fd0ff', { by: u.player }) }
    else { const veil = u.buff.hide, q = 'pow' in A ? A.pow : 1, mark = a === 'afsun' ? this.aimed(u, FAR.stun ?? 4, at) : null; u.buff.hide = 0; if (!('skill' in A) || !this.cast(u, A.skill, 1, p, { d: q + (q > 1 ? u.kit.rank * 6 : 0), at })) { u.buff.hide = veil; return false } if (mark && mark.dead < 0) mark.stun = Math.max(mark.stun, mark.boss ? .5 : 2.5) }
    p.useCd[id] = A.cd; return true
  }
  private wear(p: Player) { if (p.unit?.kit) return this.fit(p.unit); p.st = this.sum(p); this.tune(p) }
  /** Buyumlar va tanlangan kuchlar bergan xususiyatlar. */
  private sum(p: Player) { const o = total(this.lib, p.items); for (const q of POWERS) { const k = q.st && p.powers[q.id]; if (k) for (const [i, v] of Object.entries(q.st!) as [IStat, number][]) o[i] = (o[i] ?? 0) + v * k } const h = p.unit?.kit?.st; if (h) for (const [i, v] of Object.entries(h) as [IStat, number][]) o[i] = (o[i] ?? 0) + v; return o }
  /** Sandiq: maqsadga kerak qism chiqishi ehtimoli ko‘proq. Sumka to‘la bo‘lsa oltin beradi. */
  private open(p: Player, u: Unit, t: number) {
    const all = [...this.lib.keys()].filter(i => tier(this.lib, i) === t), goal = advise(this.lib, p.items, 1e9, u.def).goal, part = this.lib.get(goal)?.from.filter(i => all.includes(i) && !p.items.includes(i)) ?? [], L = part.length && this.r() < .5 ? part : all, id = L[Math.floor(this.r() * L.length)]; if (!id) return
    p.gotN++; if (p.items.length < BAG) { p.items = [...p.items, id]; p.got = id; this.wear(p) } else { const k = Math.round(fullPrice(this.lib, id) * .6); this.earn(p, k); p.got = '+' + k }
    this.emit('loot', u, .3, undefined, { by: u.player })
  }
  // --- Topshiriqlar
  private quests(p: Player, dt: number) {
    if (!this.has.shop || !this.waves.length || !p.unit) return
    const q = p.quest; if (q) { if (q.id === 'combo') q.got = Math.max(q.got, p.combo); if (q.got >= q.n) { this.earn(p, q.pay); p.quest = null; p.questT = 16; p.questN++; this.emit('quest', p.unit, .3, undefined, { by: p.unit.player, n: q.pay }) } else if ((q.t -= dt) <= 0) { p.quest = null; p.questT = 12 } return }
    if ((p.questT -= dt) > 0 || this.enemies < 3) return
    const ids = Object.keys(QUESTS) as QuestId[], id = ids[Math.floor(this.r() * ids.length)], k = Math.min(2, Math.floor(p.questN / 2)), Q = QUESTS[id]; p.quest = { id, n: Q.n[k], got: 0, t: Q.t, pay: Math.round(n(this.has.shop, 'kill') * [6, 10, 16][k] / 5) * 5 }
  }
  private step1(p: Player | null, id: QuestId, k = 1) { if (p?.quest?.id === id) p.quest.got = Math.min(p.quest.n, p.quest.got + k) }
  near2(u: Unit, R: number, at: { x: number; z: number } = u) { return this.units.filter(e => e.team !== u.team && e.dead < 0 && !e.caught && Math.hypot(e.x - at.x, e.z - at.z) < R + girth(e) && (!e.fort || this.lanes!.open(e))) }
  /** Qahramonning o‘z mahorati. Nishon kerak bo‘lib, yaqinda dushman bo‘lmasa ishlamaydi. */
  private skill(p: Player) {
    const u = p.unit; if (!u || u.dead >= 0 || u.caught || p.spinCd > 0) return false; if (this.has.seek) return this.trick(p, u)
    const id = skillOf(u.def); if (!this.cast(u, id, this.reach(p), p)) return false; p.spinCd = SKILLS[id].cd * (1 - Math.min(60, p.st.cdr ?? 0) / 100); return true
  }
  // --- Uch yo‘l qahramoni: to‘rt mahorat, mana, daraja
  /** Darajasi, xususiyatlari va buyumlaridan jon, zarba, mana va tezlik chiqadi. */
  fit(u: Unit) {
    const h = u.kit!, p = this.players[u.player] as Player | undefined, D = u.def.stats, A = attrs(u.def, h), st: Partial<Record<IStat, number>> = { armor: A.chaqqon * .22, haste: A.chaqqon * .7, regen: .4 + A.kuch * .035 }; u.trait = 'none'; st.mreg = (.3 + A.aql * .032) * (this.lanes?.T === TEMPOS.full ? 1 : 1.5); h.st = st
    const g = p ? 1 : 1 + this.time / 60 * (this.lanes?.T.gear ?? .1), H = !p && u.team === this.tough ? { hp: this.hard.hp ** .6, dmg: this.hard.dmg ** .6 } : { hp: 1, dmg: 1 }, s = p ? p.st = this.sum(p) : st
    const m = Math.round((130 + D.hp * .35 + A.kuch * 6 + (h.rank - 1) * 4 + (s.hp ?? 0)) * g * H.hp + h.heap), mm = Math.round(40 + A.aql * 5 + (s.mana ?? 0)); if (m > u.max && u.dead < 0 && u.max) u.hp += m - u.max; u.max = m; u.hp = Math.min(m, u.hp); h.mp = Math.min(mm, h.mp + (h.mmax ? Math.max(0, mm - h.mmax) : mm)); h.mmax = mm
    u.dmg = (8 + D.damage * .35 + A[A.main] * .6) * (1 + (s.dmg ?? 0) / 100) * g * H.dmg; u.speed = (1.75 + D.speed * .3) * (1 + (s.speed ?? 0) / 100)
  }
  /** Himoyasi foizda: oddiy zarbadan zirh, mahoratdan sehr himoyasi. Uch yo‘l qahramonlarining tug‘ma zirhi yumshatilgan: farqni buyum va daraja yaratadi. */
  ward(u: Unit, magic: boolean) { const d = u.def.stats, V = this.stat(u), k = u.kit ? [.3, .35] : [1, 1]; return magic ? (u.kit ? 10 : 0) + d.resist * k[1] + (V.resist ?? 0) + u.au[3] : d.armor * k[0] + (V.armor ?? 0) - (u.thin > 0 ? 14 : 0) + u.au[0] }
  stat(u: Unit): Partial<Record<IStat, number>> { return u.player >= 0 ? this.players[u.player].st : u.kit?.st ?? {} }
  learn(u: Unit, i: number) { const h = u.kit!; if (!canLearn(h, i)) return false; h.pts--; h.lv[i]++; this.fit(u); return true }
  /** Pulga tirilish narxi: daraja va vaqt bilan o‘sadi. */
  rebuyCost(p: Player) { const r = p.unit?.kit?.rank ?? 1; return Math.round((100 + r * r * 1.5 + this.time / 60 * 15) * (this.lanes?.T.price ?? 1) / 5) * 5 }
  /** i-mahoratni ishlatadi. at – odam ko‘rsatgan joy, bo‘lmasa o‘zi nishon topadi. */
  /** Kim mahorat ishlatayotgani ko‘rinsin: oyog‘i ostida doira va tepasida nomi. t – tayyorlanish vaqti (botlarda), 0 – darrov. */
  tell(u: Unit, i: number, t = 0) { u.told = this.time + t + .1; this.emit('cast', u, .05, undefined, { id: u.id, team: u.team, i, t, by: u.player }) }
  castKit(u: Unit, i: number, at?: { x: number; z: number }) {
    const h = u.kit!, s = kitOf(u.def).skills[i]; if (!s?.spell || !h.lv[i] || h.cd[i] > 0 || h.mp < s.mana || u.dead >= 0 || u.stun > 0 || u.mute > 0 || u.buff.fear > 0) return false
    const veil = u.buff.hide; u.buff.hide = 0; h.cd[i] = this.magic.cd(u, i); if (!this.magic.cast(u, i, at)) { u.buff.hide = veil; h.cd[i] = 0; return false }
    if (this.time > u.told) this.tell(u, i); this.step1(this.players[u.player] ?? null, 'skill', 1); h.mp -= s.mana; const P = this.players[u.player]; if (P) P.edge = true; return true
  }
  /** Mahorat kimga: ko‘rsatilgan joyga eng yaqini, bo‘lmasa yaqindagi qahramon, u ham bo‘lmasa eng yaqin dushman. */
  aimed(u: Unit, R: number, at?: { x: number; z: number }) { let t: Unit | null = null, bs = 1e9; for (const e of this.units) { if (e.team === u.team || e.dead >= 0 || e.fort || !this.lanes!.seen(u.team, e)) continue; const d = Math.hypot(e.x - u.x, e.z - u.z); if (d > R + .4) continue; const v = at ? Math.hypot(e.x - at.x, e.z - at.z) : d - (e.kit ? 20 : 0); if (v < bs && (!at || v < 1.8)) { bs = v; t = e } } return t }
  /** Mahoratning o‘zi: o‘yinchi ham, bot qahramon va boshliq ham shuni ishlatadi. o.d – mahorat kuchi (bo‘lmasa oddiy zarbasi). */
  cast(u: Unit, id: SkillId, k = 1, p: Player | null = null, o: { d: number; at?: { x: number; z: number }; top?: boolean } = { d: u.dmg }): boolean {
    const by = u.player, D = o.d, R = FAR[id]; let t = R ? u.kit ? this.aimed(u, R, o.at) : this.foe(u, R) : null
    const dir = o.at ? { x: o.at.x - u.x, z: o.at.z - u.z } : t ? { x: t.x - u.x, z: t.z - u.z } : p && Math.hypot(p.input.x, p.input.z) > .15 ? { ...p.input } : { x: Math.sin(u.rot), z: Math.cos(u.rot) }, dl = Math.hypot(dir.x, dir.z) || 1; dir.x /= dl; dir.z /= dl
    let spot: { x: number; y: number; z: number } | null = t; if (o.at && R && SPOT.has(id)) { const q = Math.min(dl, R), x = u.x + dir.x * q, z = u.z + dir.z * q; if (!t || (id !== 'volley' && id !== 'bomb')) spot = { x, y: this.groundAt(x, z), z }; if (!t && (id === 'volley' || id === 'bomb')) return false }
    if (R && !spot) return false
    if (id === 'sun' && !this.sunned(u).length) return false; if (id === 'blink' && !this.hop(u, dir, o.at ? Math.min(5.5, dl) : 5.5)) return false
    u.act = id === 'spin' || id === 'quake' || id === 'shade' || id === 'slash' || id === 'guard' ? 'attack' : 'cast'; u.t = .12; u.busy = .45; if (o.at || t) u.rot = Math.atan2(dir.x, dir.z)
    const did = (n: number) => this.step1(p, 'skill', n), blast = (R: number, d: number, push: number, slow = 0, chill = 1, at: { x: number; z: number } = u, magic = false) => { const L = this.near2(u, R, at); did(L.length); for (const e of L) { this.hurt(e, D * d, u.team, u, true, push, magic || !!u.kit); if (slow && !e.fort) { e.slow = Math.max(e.slow, slow); e.chill = e.boss ? Math.max(.5, chill) : chill } } return L }
    const buff = (k: keyof Unit['buff'], s: number, L: Unit[]) => { for (const e of L) { e.buff[k] = s; this.emit('power', e, .2, undefined, { by }) } did(this.near2(u, 5).length) }
    switch (id) {
      case 'spin': this.emit('spin', u, .3, undefined, { s: 2.1 * k, by }); blast(2.1 * k, 1.7, 7); break
      case 'nova': this.emit('nova', u, .1, undefined, { s: 2.8 * k, by }); blast(2.8 * k, 1.3, 2, 2.6, .3, u, true); break
      case 'quake': this.emit('quake', u, .1, undefined, { s: 2.4 * k, by }); blast(2.4 * k, 1.5, 9, 1.2, .05); break
      case 'guard': this.emit('quake', u, .1, undefined, { s: 1.9 * k, by }); blast(1.9 * k, .8, 6, 1.4, .05); buff('guard', 4, [u]); break
      case 'rage': buff('rage', 6, [u]); break
      case 'rally': this.emit('quake', u, .1, undefined, { s: 3, by }); buff('rally', 6, this.units.filter(e => e.team === u.team && e.dead < 0 && !e.fort && Math.hypot(e.x - u.x, e.z - u.z) < (o.top ? 9 : 5))); break
      case 'heal': for (const e of this.units) if (e.team === u.team && !e.fort && e.dead < 0 && Math.hypot(e.x - u.x, e.z - u.z) < 4) { e.hp = Math.min(e.max, e.hp + (u.kit ? D * 1.5 : e.max * .35)); if (!this.lanes) e.safe = 1; this.emit('heal', e, .2, undefined, { by, s: 1.2 }) } did(this.near2(u, 4).length); break
      case 'drain': { this.emit('nova', u, .1, undefined, { s: 2.7 * k, by }); const L = blast(2.7 * k, 1, 0, 1, .7, u, true).length; if (L) { u.hp = Math.min(u.max, u.hp + (u.kit ? D * (.35 + L * .2) : u.max * Math.min(.45, .08 + L * .05))); this.emit('heal', u, .2, undefined, { by, s: 1 }) } break }
      case 'storm': did(Math.max(1, this.near2(u, 2.4, t!).length)); this.fx.push({ type: 'bolt', x: u.x, y: u.y + .8, z: u.z, x2: t!.x, y2: t!.y + .5, z2: t!.z }); this.hurt(t!, D * 1.8, u.team, u, true, 3, true); this.leap(t!, u, D * 1.3, o.top ? 9 : 5); break
      case 'meteor': { const a = { x: spot!.x, y: spot!.y, z: spot!.z }; this.fx.push({ type: 'warn', ...a, s: 1.7 * k, t: .5 }); this.wait(.5, () => { this.emit('boom', a, .2); this.emit('quake', a, .1, undefined, { s: 1.7 * k, by }); for (const e of blast(1.7 * k, 1.9, 4, 0, 1, a, true)) if (!e.fort) { e.burn = D * .3; e.burnT = 3; e.burnBy = u } }); break }
      case 'bomb': did(this.near2(u, 1.7 * k, t!).length); this.emit('shoot', u); this.shots.push({ kind: 'cannon', x: u.x, y: u.y + 1, z: u.z, target: t!, tx: t!.x, ty: t!.y + .3, tz: t!.z, speed: 9, dmg: D * 1.8, team: u.team, dead: false, from: u, splash: 1.7 * k }); break
      case 'fan': { const L = this.near2(u, 4.6 * k).filter(e => { const x = e.x - u.x, z = e.z - u.z; return (x * Math.sin(u.rot) + z * Math.cos(u.rot)) / (Math.hypot(x, z) || 1) > .55 }).slice(0, 7); did(L.length); this.emit('shoot', u); for (let i = 0; i < 7; i++) { const e = L[i % L.length]; if (e) this.shots.push({ kind: 'arrow', x: u.x + Math.cos(u.rot) * (i - 3) * .14, y: u.y + .6, z: u.z - Math.sin(u.rot) * (i - 3) * .14, target: e, tx: e.x, ty: e.y + .4, tz: e.z, speed: 12, dmg: D * .62, team: u.team, dead: false, from: u }) } break }
      case 'shade': { const e = t!, l = Math.hypot(e.x - u.x, e.z - u.z) || 1, q = (.75 + girth(e)) / l, x = e.x + (e.x - u.x) * q, z = e.z + (e.z - u.z) * q, c = this.cellAt(x, z); this.emit('dash', u, .1, undefined, { r: u.rot }); if (c >= 0 && walkable(this.map, c, this.blocked) && Math.abs(this.groundAt(x, z) - u.y) < 1) { u.x = x; u.z = z; u.y = this.groundAt(x, z); u.rot += Math.PI } did(1); this.emit('power', u, .1, undefined, { by }); this.hurt(e, D * (u.kit ? 2.2 : 3), u.team, u, true, 3); break }
      case 'slash': { const i = o.at ? dir : p?.input, l = i ? Math.hypot(i.x, i.z) : 0, dx = l > .15 ? i!.x / l : Math.sin(u.rot), dz = l > .15 ? i!.z / l : Math.cos(u.rot), W = this.clear(u.x, u.z, dx, dz, 3.8); u.dx = dx; u.dz = dz; u.rot = Math.atan2(dx, dz); u.dash = W / 10.5; this.emit('dash', u, .1, undefined, { r: u.rot }); this.emit('swing', u, .35, undefined, { r: u.rot, s: 2.2, crit: true, by }); let c = 0; for (const e of this.near2(u, W + 1)) { const x = e.x - u.x, z = e.z - u.z, a = x * dx + z * dz; if (a > -.6 && Math.abs(x * dz - z * dx) < 1.05 + girth(e)) { c++; this.hurt(e, D * 1.7, u.team, u, true, 2) } } did(c); break }
      case 'volley': for (const w of [.15, .45, .75]) this.wait(w, () => { const L = this.near2(u, 2 * k, t!).slice(0, 9); did(L.length); this.emit('shoot', t!); for (const e of L) this.shots.push({ kind: 'arrow', x: e.x - 1.5, y: e.y + 6, z: e.z - 1.5, target: e, tx: e.x, ty: e.y + .4, tz: e.z, speed: 15, dmg: D * .8, team: u.team, dead: false, from: u }) }); break
      case 'hook': { const e = t!; this.fx.push({ type: 'bolt', x: u.x, y: u.y + .6, z: u.z, x2: e.x, y2: e.y + .5, z2: e.z }); this.emit('swing', u, .35, undefined, { r: u.rot, s: 1.4, by }); this.hurt(e, D * 1.5, u.team, u, true); did(1); if (e.dead < 0 && !e.boss) { e.stun = Math.max(e.stun, .9); const x0 = e.x, z0 = e.z, l = Math.hypot(u.x - x0, u.z - z0) || 1, q = Math.max(0, l - .8) / l, x = x0 + (u.x - x0) * q, z = z0 + (u.z - z0) * q; if (walkable(this.map, this.cellAt(x, z), this.blocked)) for (let i = 1; i <= 8; i++) this.wait(i * .035, () => { if (e.dead < 0) { e.x = x0 + (x - x0) * i / 8; e.z = z0 + (z - z0) * i / 8 } }) } break }
      case 'stun': { const e = t!; this.fx.push({ type: 'bolt', x: u.x, y: u.y + .8, z: u.z, x2: e.x, y2: e.y + .5, z2: e.z }); this.emit('quake', e, .1, undefined, { s: .9, by }); this.hurt(e, D * 1.5, u.team, u, true, 2, true); e.stun = Math.max(e.stun, e.boss ? .5 : 1.5); did(1); break }
      case 'blink': did(1); break
      case 'root': { const L = this.near2(u, 1.6 * k, spot!); did(L.length); this.emit('quake', spot!, .1, '#7fae52', { s: 1.6 * k, by }); for (const e of L) if (!e.fort) { this.hurt(e, D * .6, u.team, u, true, 0, true); e.slow = Math.max(e.slow, 2); e.chill = e.boss ? .5 : .03; e.burn = D * .35; e.burnT = 2; e.burnBy = u } break }
      case 'wave': { this.emit('spin', u, .2, undefined, { s: 1, by }); let c = 0; for (const e of this.near2(u, 5.6 * k)) { const x = e.x - u.x, z = e.z - u.z, a = x * dir.x + z * dir.z; if (a > 0 && Math.abs(x * dir.z - z * dir.x) < .95 + girth(e)) { c++; this.wait(a * .05, () => this.hurt(e, D * 1.5, u.team, u, true, 2, true)) } } for (let i = 1; i < 7; i++) this.wait(i * .045, () => this.emit('boom', { x: u.x + dir.x * i * .85, y: u.y, z: u.z + dir.z * i * .85 }, .2, '#ff8a2e', { s: .6 })); did(c); break }
      case 'mute': this.emit('curse', u, .2, undefined, { by }); for (const e of blast((o.top ? 4.6 : 3) * k, .8, 0, 1, .7, u, true)) e.mute = 3; break
      case 'hide': this.emit('power', u, .2, '#c07bff', { by }); u.buff.hide = 7; break
      case 'rain': { const a = { x: spot!.x, y: spot!.y, z: spot!.z }, r = 2.1 * k; this.fx.push({ type: 'warn', ...a, s: r, t: 2 }); for (let i = 0; i < 6; i++) this.wait(.25 + i * .32, () => { const q = this.r() * 6.3, b = { x: a.x + Math.cos(q) * r * .6, y: a.y, z: a.z + Math.sin(q) * r * .6 }; this.emit('boom', b, .2); blast(r, .55, 1, .5, .7, a, true) }); break }
      case 'sun': for (const e of this.sunned(u)) { this.fx.push({ type: 'warn', x: e.x, y: e.y, z: e.z, s: 1, t: .5 }); this.wait(.5, () => { if (e.dead >= 0) return; this.fx.push({ type: 'bolt', x: e.x + .6, y: e.y + 7, z: e.z, x2: e.x, y2: e.y + .3, z2: e.z }); this.emit('boom', e, .2, '#ffe48a'); this.hurt(e, D * 1.3, u.team, u, true, 2, true); did(1) }) } break
      case 'summon': if (this.lanes) { this.lanes.call(u, o.top ? 4 : 2, D); this.emit('curse', u, .2, '#8fd070', { by }) } else buff('rally', 8, this.units.filter(e => e.team === u.team && e.dead < 0 && !e.fort && Math.hypot(e.x - u.x, e.z - u.z) < 5)); did(1)
    }
    return true
  }
  /** Shu joyda tursa bo‘ladimi: mahorat bilan ko‘chganda. */
  open2(x: number, z: number, y: number) { const c = this.cellAt(x, z); return c >= 0 && walkable(this.map, c, this.blocked) && Math.abs(this.groundAt(x, z) - y) < 1 }
  /** "Osmon g‘azabi" kimga tushadi: uch yo‘lda hamma tirik raqib qahramonga, boshqa o‘yinda yaqindagi sakkiztasiga. */
  private sunned(u: Unit) { return this.lanes ? this.units.filter(e => e.team === 1 - u.team && e.kit && e.dead < 0 && !(e.buff.hide > 0)) : this.near2(u, 12).slice(0, 8) }
  hop(u: Unit, d: { x: number; z: number }, max: number) { for (let q = max; q > 1.2; q -= .5) { const c = this.cellAt(u.x + d.x * q, u.z + d.z * q); if (c >= 0 && this.near && this.near[c] >= 0 && walkable(this.map, c, this.blocked)) { this.emit('dash', u, .1, undefined, { r: Math.atan2(d.x, d.z) }); Object.assign(u, this.center(c)); this.emit('power', u, .1, undefined, { by: u.player }); return true } } return false }
  /** Bot qahramon va boshliq o‘z mahoratini ishlatadi. Zarar beradiganidan oldin yerda doira chiqadi: qochib ulgursa bo‘ladi. */
  think(u: Unit, dt: number, t: Unit | null, every = 9) {
    if ((u.skill -= dt) > 0 || !t || t.fort || u.busy > 0) return
    const id = skillOf(u.def), d = Math.hypot(t.x - u.x, t.z - u.z), far = FAR[id], area = AREA[id] ?? 0; if (d > (far ? far - .5 : id === 'heal' || id === 'rage' || id === 'rally' ? 4 : area * .8) || (id === 'heal' && u.hp > u.max * .75)) return
    u.skill = every; if (!area) return void this.cast(u, id)
    const at = far ? t : u; this.fx.push({ type: 'warn', x: at.x, y: at.y, z: at.z, s: area, t: .75 }); u.busy = .8; u.act = 'cast'; u.t = 0; this.wait(.75, () => { if (u.dead < 0) this.cast(u, id) })
  }
  /** Hozirgi yurish tezligi: muz sekinlatadi, na’ra tezlatadi. */
  pace(u: Unit) { return u.speed * (u.slow > 0 ? u.player >= 0 && !this.has.seek && !this.lanes ? Math.max(.6, u.chill) : u.chill : 1) * (u.buff.rally > 0 ? 1.2 : 1) * (u.buff.fast > 0 ? 1.6 : 1) * (u.buff.hide > 0 ? 1.12 : 1) * (this.lanes ? this.magic.walk(u) : 1) }
  /** Yashirinish o‘yinidagi hiyla. */
  private trick(p: Player, u: Unit) {
    const id = trickOf(u.def, this.isSeeker(u)), T = TRICKS[id]; if (this.hideT > 0 && this.isSeeker(u)) return false
    if (id === 'blink') {
      const l = Math.hypot(p.input.x, p.input.z), dx = l > .15 ? p.input.x / l : Math.sin(u.rot), dz = l > .15 ? p.input.z / l : Math.cos(u.rot); let to = -1
      for (let d = 5.5; d > 1.6 && to < 0; d -= .5) { const c = this.cellAt(u.x + dx * d, u.z + dz * d); if (c >= 0 && this.near && this.near[c] >= 0 && walkable(this.map, c, this.blocked)) to = c }
      if (to < 0) return false; this.emit('dash', u, .1, undefined, { r: u.rot }); Object.assign(u, this.center(to)); this.emit('power', u, .1, undefined, { by: u.player })
    } else if (id === 'roar') { const L = this.near2(u, 4.5); this.emit('quake', u, .1, undefined, { s: 4, by: u.player }); for (const e of L) { e.slow = 3; e.chill = .4 } }
    else { p.eff[id] = T.len; this.emit(id === 'shield' ? 'heal' : id === 'sprint' ? 'dash' : 'power', u, .1, undefined, { by: u.player, r: u.rot, s: 1 }) }
    p.spinCd = T.cd; return true
  }
  /** Hiylasi hozir ishlayaptimi. */
  on(u: Unit, id: TrickId) { return u.player >= 0 && (this.players[u.player].eff[id] ?? 0) > 0 }
  /** To‘lqinni vaqtidan oldin chaqirgan o‘yinchiga beriladigan oltin. */
  get early() { const w = this.waves[0]; return w ? Math.max(0, Math.ceil(w.timer)) : 0 }
  emit(type: FxType, u: { x: number; y: number; z: number }, dy = 0, color?: string, more?: { n?: number; crit?: boolean; r?: number; s?: number; by?: number; id?: number; team?: number; i?: number; t?: number }) { if (this.fx.length < 200) this.fx.push({ type, x: u.x, y: u.y + dy, z: u.z, color, ...more }) }

  // --- Daraja va kuchlar
  need(p: Player) { return this.has.powers ? needXp(n(this.has.powers, 'every'), p.rank) : 0 }
  private pow(p: Player, k: PowerId) { return p.powers[k] ?? 0 }
  private reach(p: Player) { return 1 + .2 * this.pow(p, 'wide') }
  /** Qurol darajasi va kuchlardan kelib chiqadigan zarba, jon va tezlik. */
  private tune(p: Player) { const u = p.unit; if (!u) return; u.dmg = u.def.stats.damage * (1 + .4 * (p.level - 1)) * (1 + .25 * this.pow(p, 'sharp') + (p.st.dmg ?? 0) / 100); const m = Math.round(u.def.stats.hp * (1 + .3 * this.pow(p, 'heart')) + (p.st.hp ?? 0)); if (m > u.max && u.dead < 0) u.hp += m - u.max; u.max = m; u.hp = Math.min(m, u.hp); u.speed = u.def.stats.speed * (1 + .12 * this.pow(p, 'wind') + (p.st.speed ?? 0) / 100) }
  private gain(p: Player, k: number) {
    if (!this.has.powers) return; p.xp += k; if (p.offer.length || p.xp < this.need(p)) return
    p.xp -= this.need(p); p.rank++; const pool = POWERS.filter(q => this.pow(p, q.id) < q.max && (!q.need || !!this.has[q.need]) && !(q.id === 'bolt' && p.unit && isRanged(p.unit.def) && this.pow(p, 'bolt') > 2)); p.offer = []; p.offerT = 0
    while (p.offer.length < 3 && pool.length) p.offer.push(pool.splice(Math.floor(this.r() * pool.length), 1)[0].id)
    if (p.unit) this.emit('level', p.unit, .2, undefined, { by: p.unit.player })
  }
  private pick(p: Player, i: number) { const k = p.offer[i]; if (!k) return false; p.powers[k] = this.pow(p, k) + 1; p.offer = []; this.wear(p); if (p.unit) p.unit.hp = Math.min(p.unit.max, p.unit.hp + p.unit.max * (k === 'heart' ? 1 : .2)); if (p.unit) this.emit('power', p.unit, .2, undefined, { by: p.unit.player }); this.gain(p, 0); return true }
  private drop(u: Unit) {
    if (this.has.shop && (u.boss || u.elite && this.r() < .5)) this.drops.push({ kind: 'box', tier: +u.boss, x: u.x, y: u.y + .3, z: u.z, vx: 0, vz: 0, t: 0 })
    if (!this.has.powers) return; const k = u.boss ? 10 : 1
    for (let i = 0; i < k; i++) { const a = this.r() * 6.283, v = 1.2 + this.r() * (u.boss ? 3 : 1); this.drops.push({ kind: 'xp', x: u.x, y: u.y + .3, z: u.z, vx: Math.cos(a) * v, vz: Math.sin(a) * v, t: 0 }) }
    if (u.boss || this.r() < .1) this.drops.push({ kind: 'heart', x: u.x, y: u.y + .3, z: u.z, vx: 0, vz: 0, t: 0 })
    if (this.drops.length > 120) this.drops.splice(0, this.drops.length - 120)
  }
  private collect(dt: number) {
    for (const d of this.drops) {
      d.t += dt; if (d.kind === 'rune') continue; const s = Math.exp(-dt * 5); d.x += d.vx * dt; d.z += d.vz * dt; d.vx *= s; d.vz *= s; d.y += (this.groundAt(d.x, d.z) + .22 - d.y) * Math.min(1, dt * 8); if (d.t < .35) continue
      let t: Player | null = null, bd = 2.3; for (const p of this.players) if (p.unit && p.unit.dead < 0) { const q = Math.hypot(p.unit.x - d.x, p.unit.z - d.z) - (p.st.pull ?? 0); if (q < bd) { bd = q; t = p } }
      if (!t) continue; const u = t.unit!; bd = Math.hypot(u.x - d.x, u.z - d.z); if (bd > .4) { const v = Math.min(1, dt * (6 + 5 * Math.max(0, 2.3 - bd)) / bd); d.x += (u.x - d.x) * v; d.z += (u.z - d.z) * v; continue }
      d.t = 1e9; if (d.kind === 'box') this.open(t, u, d.tier ?? 0); else if (d.kind === 'heart') { u.hp = Math.min(u.max, u.hp + u.max * .25); this.emit('heart', u, .5) } else { this.emit('xp', u, .4, undefined, { by: u.player }); this.gain(t, 1) }
    }
    if (this.drops.some(d => d.t > (d.kind === 'box' ? 120 : d.kind === 'rune' ? 400 : 45))) this.drops = this.drops.filter(d => d.t < (d.kind === 'box' ? 120 : d.kind === 'rune' ? 400 : 45))
  }
  /** Har o‘yinchi uchun: kombo, tayyorlanish vaqtlari, atrofida uchadigan xanjarlar. */
  private heroes(dt: number) {
    for (const p of this.players) {
      p.dashCd = Math.max(0, p.dashCd - dt); p.spinCd = Math.max(0, p.spinCd - dt); for (const k in p.eff) p.eff[k as TrickId] = Math.max(0, p.eff[k as TrickId]! - dt); if (p.combo && (p.comboT -= dt) <= 0) p.combo = 0; if ((p.chainT -= dt) <= 0) p.chain = 0
      if (p.offer.length && (p.offerT += dt) > 20) this.pick(p, 0)
      this.quests(p, dt); if (this.has.shop && (this.has.team || this.lanes) && !this.has.gold) p.purse += dt * (this.lanes ? this.lanes.T.drip : 1.5); if (this.lanes) this.post(p, dt); p.buyCd = Math.max(0, p.buyCd - dt); p.hitT -= dt
      p.homeCd = Math.max(0, p.homeCd - dt); if (p.recall > 0 && p.unit) { const u = p.unit; if (Math.hypot(p.input.x, p.input.z) > .15 || u.dead >= 0) p.recall = 0; else if ((p.recall -= dt) <= 0) { p.recall = 0; p.homeCd = this.lanes!.T.home; if (!this.flies(p)) p.stock.tp = Math.max(0, p.stock.tp - 1); this.emit('nova', u, .1, undefined, { s: 1 }); Object.assign(u, this.center(p.toFort >= 0 ? this.around(p.toFort, 2) : u.home)); this.emit('power', u, .2, undefined, { by: u.player }) } }
      const u = p.unit, k = this.pow(p, 'blades'); if (u && u.dead < 0) {
        p.rushT = Math.max(0, p.rushT - dt); if (this.owns(u, 'tiklan') && u.hp < u.max && this.time - Math.max(-9, ...u.kit!.by.values()) > 5) u.hp = Math.min(u.max, u.hp + u.max * .035 * dt)
        if (p.st.regen && !u.kit) u.hp = Math.min(u.max, u.hp + p.st.regen * dt)
        if (p.st.aura && (p.auraT -= dt) <= 0) { p.auraT = .5; for (const e of this.near2(u, 2.1)) this.sear(e, u.dmg * p.st.aura / 200, u) }
      }
      if (!u || u.dead >= 0 || !k) continue
      const was = p.orbit; p.orbit += dt * 3.4; if (Math.floor(was / .35) === Math.floor(p.orbit / .35)) continue
      const R = this.bladeR(p); for (const e of this.units) if (e.team !== u.team && e.dead < 0) { const q = Math.hypot(e.x - u.x, e.z - u.z); if (q > R - .45 && q < R + .45) for (let i = 0; i < k; i++) { const a = p.orbit + i / k * 6.283, x = u.x + Math.cos(a) * R, z = u.z + Math.sin(a) * R; if (Math.hypot(e.x - x, e.z - z) < .62) { this.hurt(e, u.dmg * .5, u.team, u, false, 2); break } } }
    }
  }
  bladeR(p: Player) { return 1.25 * this.reach(p) }

  // --- Minoralar
  towerAt(c: number) { return this.towers.find(t => t.cell === c) }
  private occupied(c: number) { return this.players.some(p => p.unit && p.unit.dead < 0 && this.cellAt(p.unit.x, p.unit.z) === c) }
  canBuild(c: number) {
    if (this.near && this.near[c] < 0) return false
    const m = this.map
    if (c < 0 || m.ground[c] === WATER || m.ground[c] === PATH || m.items[c] || this.blocked[c] || c === m.start || c === m.base || c === m.spawn || this.occupied(c)) return false
    if (!this.waves.some(w => w.block.p.to === 'base') || this.drawn) return true
    this.blocked[c] = 1; const ok = route(m, this.blocked).ok; this.blocked[c] = 0; return ok
  }
  build(c: number, d: AssetDef, free = false) {
    if (!d.tower || (!free && this.gold < d.tower.price) || !this.canBuild(c)) return false
    if (!free) this.gold -= d.tower.price
    this.towers.push({ aim: 'first', kills: 0, cell: c, def: d, level: 1, cd: .3, rot: Math.PI / 4, spent: d.tower.price, kick: 0, hp: d.hp ?? 120, max: d.hp ?? 120, flash: 0 }); this.blocked[c] = 1; this.emit('build', this.center(c)); this.repath(); return true
  }
  /** Balandlikdagi minora uzoqroq otadi. */
  reachAt(range: number, cell: number) { return range * (1 + .08 * Math.max(0, this.map.level[cell] ?? 0)) }
  stats(t: Tower) { const s = t.def.tower!, q = t.level > 1 ? s.next[t.level - 2] ?? s : s; return { damage: q.damage * (1 + Math.max(0, ...this.players.map(p => p.st.tower ?? 0)) / 100), range: this.reachAt(q.range, t.cell), rate: q.rate } }
  upgradeCost(t: Tower) { return t.hp <= 0 ? -1 : t.def.tower!.next[t.level - 1]?.price ?? -1 }
  upgrade(t: Tower) { const c = this.upgradeCost(t); if (c < 0 || this.gold < c) return false; this.gold -= c; t.spent += c; t.level++; const m = Math.round((t.def.hp ?? 120) * (1 + .5 * (t.level - 1))); t.hp += m - t.max; t.max = m; this.emit('build', this.center(t.cell)); return true }
  refund(t: Tower) { return Math.round(t.spent * (t.hp > 0 ? .7 : .25)) }
  repairCost(t: Tower) { return t.hp >= t.max ? 0 : Math.max(5, Math.round(t.def.tower!.price * .5 * (1 - t.hp / t.max))) }
  repair(t: Tower) { const c = this.repairCost(t); if (!c || this.gold < c) return false; this.gold -= c; t.hp = t.max; this.emit('build', this.center(t.cell)); return true }
  /** Dushman binoga zarba beradi: joni tugasa vayronaga aylanadi va tuzatilguncha otmaydi. */
  private ram(t: Tower, d: number, magic: boolean) { if (t.hp <= 0) return; t.hp = Math.max(0, t.hp - d * (1 - (magic ? 0 : t.def.armor ?? 0) / 100)); t.flash = 1; const p = this.center(t.cell); this.emit(t.hp > 0 ? 'chop' : 'ruin', p, .6) }
  /** Bino buzadigan dushmanning yonidagi minora. */
  private prey(u: Unit) { const R = isRanged(u.def) ? 3 : u.boss ? 1.9 : 1.5; let b: Tower | null = null, bd = R; for (const t of this.towers) if (t.hp > 0) { const p = this.center(t.cell), q = Math.hypot(p.x - u.x, p.z - u.z); if (q < bd) { bd = q; b = t } } return b }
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
    p.bag.wood -= q.wood; p.bag.stone -= q.stone; const f = k === 'wall' ? this.fence : undefined, hp = k === 'wall' ? f?.hp ?? 80 : 50; this.builds.push({ cell: c, kind: k, hp, max: hp }); this.blocked[c] = 1; this.emit('build', this.center(c)); this.repath(); return true
  }
  /** Yasaladigan devor shu kartadagi birinchi to‘siqning joni va zirhini oladi. */
  get fence() { for (const a of this.assets.values()) if (a.kind === 'fence') return a; return undefined }
  private wreck(b: Build, d: number) { b.hp -= b.kind === 'wall' ? d * (1 - (this.fence?.armor ?? 0) / 100) : d; const p = this.center(b.cell); this.emit('chop', p, .4); if (b.hp > 0) return; this.builds = this.builds.filter(x => x !== b); this.blocked[b.cell] = 0; this.emit('boom', p, .3); this.repath() }
  private nodeNear(u: Unit) { let best = -1, bd = 1.45; for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) { const c = this.cellAt(u.x + x, u.z + z); if (c < 0 || !this.map.items[c]) continue; const k = this.assets.get(this.map.items[c]!)?.kind; if (!k || !NODE[k]) continue; const q = this.center(c), d = Math.hypot(q.x - u.x, q.z - u.z); if (d < bd) { bd = d; best = c } } return best }
  private gather(p: Player, u: Unit, dt: number) {
    const b = this.has.gather, c = b ? this.nodeNear(u) : -1; if (c < 0 || !b) return false
    const id = this.map.items[c]!, res = NODE[this.assets.get(id)!.kind]!, cap = this.has.bag ? n(this.has.bag, 'cap') : 99
    if (p.bag[res] >= cap) return false
    const q = this.center(c); this.turn(u, Math.atan2(q.x - u.x, q.z - u.z), dt); this.act(u, 'work')
    if (u.cd > 0) return true
    u.cd = 1; const hp = (this.nodes.get(c) ?? 3) - 1; this.emit('chop', q, .5); if (hp > 0) { this.nodes.set(c, hp); return true }
    this.nodes.delete(c); p.bag[res] = Math.min(cap, p.bag[res] + Math.round(n(b, res) * (1 + (p.st.yield ?? 0) / 100))); this.map.items[c] = null; this.mapDirty = true; this.regrow.push({ cell: c, id, t: n(b, 'back') }); this.emit('pick', q, .5, res === 'wood' ? '#a9744a' : res === 'stone' ? '#b4bcc2' : '#e4574a'); this.repath(); return true
  }

  // --- Ko‘rish
  sees(s: Unit, u: Unit) {
    if (this.on(u, 'vanish')) return false; const dx = u.x - s.x, dz = u.z - s.z, d = Math.hypot(dx, dz); if (d < .55) return true
    if (d > this.seeRange) return false
    if (this.map.ground[this.cellAt(u.x, u.z)] === GRASS && d > .9) return false
    if (d > 1 && (dx * Math.sin(s.rot) + dz * Math.cos(s.rot)) / d < Math.cos(CONE)) return false
    return this.clear(s.x, s.z, dx / d, dz / d, d) >= d - .01
  }
  /** Quvlovchiga yordam: har 14 soniyada qisqa muddat eng yaqin yashiringanning tomoni bilinadi. */
  scent(s: Unit): Unit | null { if (!this.isSeeker(s) || (this.pass ? this.time % 6 > 2.5 : this.hideT > 0 || this.time % 14 > 2.5)) return null; let t: Unit | null = null, bd = 1e9; for (const h of this.units) if (this.isHider(h) && !h.caught) { const d = Math.hypot(h.x - s.x, h.z - s.z); if (d < bd) { bd = d; t = h } } return t }
  /** Nur to‘siqqacha qancha masofa bosib o‘tadi. */
  clear(x: number, z: number, dx: number, dz: number, max: number) {
    const from = this.cellAt(x, z), L = this.map.level[from] ?? 0
    for (let d = .2; d < max; d += .2) { const c = this.cellAt(x + dx * d, z + dz * d); if (c < 0) return d; if (c !== from && (this.map.items[c] || this.blocked[c] || this.map.level[c] > L)) return d }
    return max
  }
  // --- Qorong‘ulik: har kim faqat o‘zi ko‘rib turganini ko‘radi
  get sight() { return this.has.dark ? n(this.has.dark, 'see') : 99 }
  /** Mash’al va o‘tkir ko‘z qo‘shadigan kataklar. */
  glim(u: Unit | null) { return u ? this.players[u.player]?.st.light ?? 0 : 0 }
  /** Qarab turgan tomonidan a burchakda necha katak ko‘radi: oldini uzoq, atrofini yaqin. */
  lookR(a: number, v: Unit | null = null) { const D = this.has.dark; return !D ? 99 : (Math.cos(a) > .42 ? n(D, 'see') : n(D, 'near')) + this.glim(v) }
  /** v ning ko‘zi u ga tushadimi: masofa, qarash tomoni, devor va baland o‘t hisobga olinadi. */
  private glance(v: Unit, u: Unit) {
    const dx = u.x - v.x, dz = u.z - v.z, d = Math.hypot(dx, dz); if (d < .8) return true
    if (d > 1.5 && this.map.ground[this.cellAt(u.x, u.z)] === GRASS && u.act !== 'run') return false
    return d <= this.lookR(Math.atan2(dx, dz) - v.rot, v) && this.clear(v.x, v.z, dx / d, dz / d, d) >= d - .3
  }
  /** O‘yinchi me ekranida u chiziladimi. */
  shows(me: Unit | null, side: number, u: Unit): boolean {
    if (!this.has.dark || !me || u === me) return this.lanes ? this.lanes.seen(side, u) : this.visibleTo(side, u)
    if (this.on(u, 'vanish') && u.team !== me.team) return false
    return this.on(me, 'watch') || this.lamps.some(l => l.lit && Math.hypot(l.x - u.x, l.z - u.z) < 2.6) || this.glance(me, u)
  }
  /** Shu tomon ko‘ziga ko‘rinadimi (qidiruvchi yashiringanni faqat topganda ko‘radi). */
  visibleTo(side: number, u: Unit) { return !this.has.seek || this.pass || side === this.hiderSide || !this.isHider(u) || u.caught || this.units.some(s => this.isSeeker(s) && this.on(s, 'watch')) || this.units.some(s => this.isSeeker(s) && this.hideT <= 0 && this.sees(s, u)) }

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
    this.bins(); this.lanes?.step(dt); if (this.lanes) this.magic.step(dt); this.heroes(dt)
    for (const u of this.units) this.move(u, dt)
    if (this.drops.length) this.collect(dt)
    if (this.units.some(u => u.dead > 1.6 && !this.stays(u))) this.units = this.units.filter(u => u.dead <= 1.6 || this.stays(u))
    for (const t of this.towers) this.fire(t, dt)
    for (const s of this.shots) this.fly(s, dt)
    if (this.shots.some(s => s.dead)) this.shots = this.shots.filter(s => !s.dead)
    if (this.lamps.length) this.kindle(dt); if (this.has.seek && this.hideT <= 0) this.catching(dt)
    this.judge()
  }
  private stays(u: Unit) { return u.player >= 0 || !!u.fort || u.ai === 'champ' || u.caught || (!!this.has.team && u.home >= 0 && !u.wave) }
  private stress() {
    const p = [...this.pool.values()].flat(); if (!p.length) return
    const path = [...this.toBase.keys()].filter(i => this.toBase[i] > 0), want = this.opt.stress!
    while (this.units.length < want) this.units.push(this.unit(p[this.units.length % p.length], path[Math.floor(this.r() * path.length)], 1e6, 1, 'base'))
    if (this.units.length > want) this.units.length = want
  }
  setStress(k: number) { this.opt.stress = k }
  private runWaves(dt: number) {
    for (const w of this.waves) {
      const b = w.block, pool = this.pool.get(w)!; if (!pool.length || !this.starts.length) continue
      if (w.queue.length) { if ((w.gap -= dt) <= 0) { const u = this.unit(w.queue.shift()!, this.gate(w), (1 + n(b, 'power') / 100) ** (w.n - 1), 1, b.p.to === 'hero' ? 'hunt' : 'base'); u.wave = w; u.dmg *= 1 + ((1 + n(b, 'power') / 100) ** (w.n - 1) - 1) * .5; if (w.rare > 0 && this.r() < w.rare / (w.queue.length + 1)) { w.rare--; this.rise(u) } this.units.push(u); w.gap = Math.min(.6, n(b, 'gap') * .6 / (n(b, 'size') + n(b, 'more') * w.n)) } }
      else if (w.open && !w.left) { w.open = false; if (this.has.gold) this.gold += n(this.has.gold, 'wave'); else if (this.has.shop) for (const p of this.players) this.earn(p, n(this.has.shop, 'wave')) }
      if (b.p.when === 'night' && this.has.night && this.day > .5) continue
      if (w.n < n(b, 'count') && !w.queue.length && (w.timer -= dt) <= 0) {
        w.n++; w.timer = n(b, 'gap'); w.queue.push(...w.plan); const k = w.plan.length, el = n(b, 'elite'); w.rare = el && w.n >= el ? 1 + Math.floor((w.n - el) / 5) : 0; this.compose(w)
        w.left += k; w.open = true; this.emit('wave', this.center(this.gate(w)), 0, undefined, { n: w.n })
        const bs = this.has.boss, bd = bs && w === this.waves[0] && w.n % n(bs, 'every') === 0 ? this.chars.get(bs.p.char as string) : undefined
        if (bs && bd) { const u = this.unit(bd, this.gate(w), n(bs, 'hp') * (1 + n(b, 'power') / 100) ** (w.n - 1), 1, b.p.to === 'hero' ? 'hunt' : 'base'); Object.assign(u, { boss: true, wave: w, ox: 0, oz: 0, dmg: u.dmg * 1.3 }); w.left++; this.units.push(u); this.emit('boss', u, .5) }
      }
    }
  }
  private compose(w: WaveRun) { w.plan = this.planOf(w, w.n + 1) }
  /** N-to‘lqinda kimlar keladi: oldindan ma’lum, shuning uchun ro‘yxatda ko‘rsatsa bo‘ladi. */
  private planOf(w: WaveRun, N: number) {
    const r = rng((this.opt.seed ?? 1) * 97 + N * 13 + this.waves.indexOf(w)), plan: CharacterDef[] = [], pool = this.pool.get(w)!, b = w.block, k = n(b, 'size') + n(b, 'more') * (N - 1), kinds = Math.min(pool.length, 1 + Math.floor((N - 1) / 2))
    if (pool.length) for (let i = 0; i < k; i++) plan.push(pool[kinds > 1 && i % 3 === 0 ? kinds - 1 : Math.floor(r() * Math.max(1, kinds - 1))])
    return plan
  }
  /** Keyingi to‘lqinda kimdan nechta kelishi va boshliq bormi. */
  get forecast() { return this.wave(this.waves[0]?.n + 1) }
  wave(N: number) {
    const w = this.waves[0]; if (!w || N > n(w.block, 'count')) return []
    const m = new Map<CharacterDef, number>(); for (const d of N === w.n + 1 ? w.plan : this.planOf(w, N)) m.set(d, (m.get(d) ?? 0) + 1); const bs = this.has.boss, bd = bs && N % n(bs, 'every') === 0 ? this.chars.get(bs.p.char as string) : undefined
    return [...(bd ? [{ def: bd, n: 1, boss: true }] : []), ...[...m].map(([def, k]) => ({ def, n: k, boss: false }))]
  }
  private rise(u: Unit) { const L = Object.keys(ELITES) as EliteId[], e = ELITES[u.elite = L[Math.floor(this.r() * L.length)]]; u.max = u.hp = Math.round(u.hp * e.hp); u.speed *= e.speed; u.dmg *= e.dmg }
  /** Bir nechta darvoza bo‘lsa to‘lqinlar navbat bilan keladi, har uchinchisi hammasidan birdan. */
  private gate(w: WaveRun) { const S = this.starts, k = S.length; return S[k < 2 ? 0 : w.n % 3 === 0 ? w.queue.length % k : (w.n - 1) % k] }
  private grid = new Map<number, Unit[]>()
  /** Sheriklarini kuchaytiradiganlar */ private leads: Unit[] = []
  private bins() { this.leads = this.units.filter(u => u.dead < 0 && (u.trait === 'lead' || (this.players[u.player]?.st.lead ?? 0) > 0)); this.grid.clear(); for (const u of this.units) if (u.dead < 0 && (u.ai === 'hunt' || u.ai === 'lane' || u.ai === 'champ' || u.ai === 'wild')) { const c = this.cellAt(u.x, u.z), g = this.grid.get(c); if (g) g.push(u); else this.grid.set(c, [u]) } }
  slide(u: Unit, dx: number, dz: number, round = true) { const p = walkStep(this.map, u, dx, dz, this.blocked, round); u.x = p.x; u.z = p.z }
  act(u: Unit, a: Act) { if (u.act !== a) { u.act = a; if (a !== 'walk' && a !== 'run') u.t = 0 } }
  turn(u: Unit, a: number, dt: number) { const d = Math.atan2(Math.sin(a - u.rot), Math.cos(a - u.rot)); u.rot += d * Math.min(1, dt * 12) }
  private nearFire(u: Unit) { for (const b of this.builds) if (b.kind === 'fire') { const p = this.center(b.cell); if (Math.hypot(p.x - u.x, p.z - u.z) < 2.6) return true } return false }
  private foe(u: Unit, R: number) { let t: Unit | null = null; for (const e of this.units) if (e.team !== u.team && e.dead < 0 && !e.caught && (!e.fort || this.lanes!.open(e)) && (!this.lanes || this.lanes.seen(u.team, e))) { const d = Math.hypot(e.x - u.x, e.z - u.z) - girth(e); if (d < R) { R = d; t = e } } return t }

  private move(u: Unit, dt: number) {
    u.t += dt * (u.act === 'walk' || u.act === 'run' ? Math.max(.6, u.speed * (u.slow > 0 ? u.chill : 1) / (u.act === 'run' ? 2.4 : .86) / (u.boss ? 1.6 : 1)) : 1); u.flash = Math.max(0, u.flash - dt * 6); u.slow = Math.max(0, u.slow - dt); u.safe -= dt; u.hold -= dt; u.cd -= dt; u.busy -= dt; for (const k in u.buff) if (u.buff[k as 'guard'] > 0) u.buff[k as 'guard'] -= dt; u.stun -= dt; u.mute -= dt; u.thin -= dt; if (u.buff.pure > 0) u.stun = u.mute = u.slow = 0; if (u.life > 0 && u.dead < 0 && (u.life -= dt) <= 0) { u.hp = 0; u.dead = 1.7; this.emit('curse', u, .3, '#8fd070', { by: -1 }); return }
    if (u.dead < 0 && u.trait === 'toil') u.hp = Math.min(u.max, u.hp + u.max * .008 * dt); else if (u.dead < 0 && u.trait === 'mend' && this.time - u.last > 4) u.hp = Math.min(u.max, u.hp + u.max * .03 * dt); else if (u.dead < 0 && u.trait === 'siphon' && (u.last += dt) > .5) { u.last = 0; for (const e of this.near2(u, 2).slice(0, 4)) if (!e.fort) { const d = u.dmg * .16; this.sear(e, d, u); u.hp = Math.min(u.max, u.hp + d) } }
    if (u.dead < 0 && u.burnT > 0) { const q = Math.ceil(u.burnT * 2); u.burnT -= dt; if (Math.ceil(u.burnT * 2) !== q) this.sear(u, u.burn / 2, u.burnBy) } if (u.elite === 'heal' && u.dead < 0) u.hp = Math.min(u.max, u.hp + u.max * .035 * dt)
    if (u.dead >= 0) {
      u.dead += dt; const p = this.players[u.player], wait = u.fort ? 1e9 : p ? p.revive : u.ai === 'champ' ? this.lanes!.back(u) : this.has.team ? n(this.has.team, 'back') : 1e9
      if (this.stays(u) && !u.caught && u.dead >= wait) { Object.assign(u, this.center(u.home), { hp: u.max, dead: -1, act: 'idle', risen: false }); u.way = 1; u.prey = null; u.flee = false; u.life = 0; if (u.kit) { this.fit(u); u.hp = u.max; u.kit.mp = u.kit.mmax; u.kit.by.clear(); u.stun = u.mute = u.slow = u.burnT = 0; for (const k in u.buff) u.buff[k as 'guard'] = 0 } if (p) p.food = Math.max(p.food, 50); else if (this.lanes) { /* bot qahramon yuqorida tayyorlandi */ } else if (this.has.team) { const k = 1 + this.time / 60 * (u.team ? .6 * this.hard.hp : .4); u.max = u.hp = Math.round(u.def.stats.hp * k * (u.team ? this.hard.hp : 1)); u.dmg = u.def.stats.damage * k * (u.team ? this.hard.dmg : 1) } this.emit('build', u); this.aimT = 0 }
      return
    }
    const c = this.cellAt(u.x, u.z); u.y += (this.groundAt(u.x, u.z) - u.y) * Math.min(1, dt * 25)
    if (u.kx || u.kz) { if (u.ai !== 'base' && u.ai !== 'fort') this.slide(u, u.kx * dt, u.kz * dt, false); const q = Math.exp(-dt * 9); u.kx *= q; u.kz *= q; if (Math.abs(u.kx) + Math.abs(u.kz) < .1) u.kx = u.kz = 0 }
    if (u.caught) return this.act(u, 'sneak')
    if (u.stun > 0 && !u.fort) return this.act(u, 'idle')
    // Qo‘rqitilgan qochadi, jalb qilingan o‘sha qahramonga hujum qiladi: o‘z xohishi bilan yurolmaydi
    if ((u.buff.fear > 0 || u.buff.taunt > 0) && u.hexBy && !u.fort && u.dash <= 0) { const e = u.hexBy, run = u.buff.fear > 0, x = e.x - u.x, z = e.z - u.z, l = Math.hypot(x, z) || 1, k = this.pace(u) * dt * (run ? -.8 : 1) / l, R = isRanged(u.def) ? 4 : 1.1; this.turn(u, Math.atan2(run ? -x : x, run ? -z : z), dt); if (run || l > R) { this.slide(u, x * k, z * k); return this.act(u, 'run') } if (e.dead < 0 && u.cd <= 0) { u.cd = u.kit ? this.beat(u) : 1.25; this.strike(u, e) } if (u.busy <= 0) this.act(u, 'idle'); return }
    if (u.dash > 0 && u.ai !== 'base') { u.dash -= dt; this.slide(u, u.dx * 10.5 * dt, u.dz * 10.5 * dt); return this.act(u, 'run') }
    if (u.ai === 'player') return this.movePlayer(u, dt)
    if (u.ai === 'seek' || u.ai === 'hide') return this.moveSneaky(u, dt)
    if (this.lanes) return this.lanes.move(u, dt)
    const far = isRanged(u.def) ? 3.6 : u.boss ? 1.45 : .85, h = this.opt.stress ? null : u.ai === 'hunt' ? this.foe(u, u.team ? 99 : 60) : this.players.length ? this.foe(u, far) : null, dh = h ? Math.hypot(h.x - u.x, h.z - u.z) : 99
    if (u.ai === 'hunt' && (u.boss || this.has.team)) this.think(u, dt, h && dh < 7 ? h : null, u.boss ? 7 : 11)
    if (h && dh < far && u.busy <= 0 && Math.abs(h.y - u.y) < 1) { this.turn(u, Math.atan2(h.x - u.x, h.z - u.z), dt); if (u.cd <= 0) { u.cd = u.boss ? 2.4 : 1.3; if (this.heavy(u)) this.slam(u, h); else this.strike(u, h) } if (u.ai === 'hunt') { if (u.busy <= 0) this.act(u, 'idle'); this.push(u, dt); return } }
    if (u.busy > 0 && u.ai === 'hunt') return
    if (u.def.stats.siege && u.team === 1 && this.towers.length && !this.opt.stress && !(h && dh < 2)) {
      const t = this.prey(u); if (t) { const p = this.center(t.cell), far = isRanged(u.def); this.turn(u, Math.atan2(p.x - u.x, p.z - u.z), dt); if (u.busy <= 0) this.act(u, 'idle'); if (u.cd <= 0) { u.cd = u.boss ? 2.2 : 1.6; u.act = u.def.weapon === 'bow' ? 'shoot' : u.def.weapon === 'staff' ? 'cast' : 'attack'; u.t = 0; u.busy = .6; this.later.push({ t: far ? .5 : .3, fn: () => { if (u.dead < 0) this.ram(t, u.dmg, u.def.weapon === 'staff') } }) } return }
    }
    let v = this.pace(u); if (this.has.night && u.team === 1) { v *= 1 + (1 - this.day) * n(this.has.night, 'fast') / 100; if (this.builds.length && this.nearFire(u)) v *= .5 }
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
  next(f: Int16Array, c: number) { let best = -1; for (const q of neighbours(this.map, c)) if (f[q] >= 0 && (best < 0 || f[q] < f[best]) && Math.abs(this.map.level[q] - this.map.level[c]) <= 1) best = q; return best }
  /** Bir-birining ustiga chiqib qolmasligi uchun qo‘shnilardan itariladi. */
  push(u: Unit, dt: number) {
    let px = 0, pz = 0; const X = Math.floor(u.x), Z = Math.floor(u.z)
    for (let z = Z - 1; z <= Z + 1; z++) for (let x = X - 1; x <= X + 1; x++) for (const o of this.grid.get(z * this.map.w + x) ?? []) { if (o === u) continue; const dx = u.x - o.x, dz = u.z - o.z, d = Math.hypot(dx, dz); if (d < .46) { const k = (.46 - d) / (d + .01); px += (dx || (u.id - o.id) * .001) * k; pz += dz * k } }
    if (px || pz) { const l = Math.hypot(px, pz), k = Math.min(l, .5) / l * dt * 6; this.slide(u, px * k, pz * k, false) }
  }

  // --- Yashinmachoq botlari
  private moveSneaky(u: Unit, dt: number) {
    const seeker = u.ai === 'seek'; if (u.hold > 0 || (seeker && this.hideT > 0)) return this.act(u, 'idle')
    if (this.pass) return this.chase(u, dt)
    u.think -= dt; const c = this.cellAt(u.x, u.z)
    if (seeker) {
      if (u.think <= 0) { u.think = .3; let t: Unit | null = null, bd = 99; for (const h of this.units) if (this.isHider(h) && !h.caught && this.sees(u, h)) { const d = Math.hypot(h.x - u.x, h.z - u.z); if (d < bd) { bd = d; t = h } } if (t) { this.goTo(u, this.cellAt(t.x, t.z)) } }
    } else if (u.think <= 0) {
      u.think = .4; let s: Unit | null = null, bd = 99; for (const q of this.units) if (this.isSeeker(q)) { const d = Math.hypot(q.x - u.x, q.z - u.z); if (d < bd) { bd = d; s = q } }
      if (u.goal < 0) this.goTo(u, this.hideSpot(u, s, false)); else if (s && this.hideT <= 0 && (bd < 1.8 || this.sees(s, u))) { u.think = 1.6; this.goTo(u, this.hideSpot(u, s, true)) }
      else if (this.hideT <= 0) this.errand(u, c)
    }
    if (u.busy > 0) { if (seeker) { u.rot += dt * 2.4 * (u.id % 2 ? 1 : -1); this.act(u, 'idle') } return }
    if (u.goal >= 0 && u.nav && c !== u.goal) {
      const b = this.next(u.nav, c); if (b < 0) { u.goal = -1; return }
      const p = this.center(b), dx = p.x - u.x, dz = p.z - u.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, u.speed * (u.slow > 0 ? u.chill : 1) * dt / d); this.turn(u, Math.atan2(dx, dz), dt); u.x += dx * k; u.z += dz * k; this.act(u, u.speed > 1.7 ? 'run' : 'walk'); return
    }
    const p = this.center(c), dx = p.x - u.x, dz = p.z - u.z; u.x += dx * Math.min(1, dt * 4); u.z += dz * Math.min(1, dt * 4)
    if (seeker) { u.busy = 1.6; const L = this.lamps.filter(l => !l.lit); if (L.length && this.r() < .6) return this.goTo(u, (L.find(l => l.k > 0 && this.r() < .6) ?? L[Math.floor(this.r() * L.length)]).near); const m = this.map, f = field(m, c, false, this.blocked), cells = [...f.keys()].filter(i => f[i] > 3); let g = -1, bs = -1e9; for (let i = 0; i < 6 && cells.length; i++) { const q = cells[Math.floor(this.r() * cells.length)], s = this.cover(q) * .5 + Math.min(f[q], 10) * .4 + this.r() * 8; if (s > bs) { bs = s; g = q } } if (g >= 0) this.goTo(u, g) }
    else this.act(u, 'sneak')
  }
  private goTo(u: Unit, c: number) { if (c === u.goal || c < 0) return; u.goal = c; u.nav = field(this.map, c, false, this.blocked) }
  private cover(c: number) { return (this.map.ground[c] === GRASS ? 4 : 0) + neighbours(this.map, c).filter(q => this.map.items[q] || this.map.level[q] > this.map.level[c]).length }
  private hideSpot(u: Unit, s: Unit | null, run: boolean) {
    const f = field(this.map, this.cellAt(u.x, u.z), false, this.blocked), cells = [...f.keys()].filter(i => f[i] > (run ? 2 : 0) && i !== this.map.start); let g = this.cellAt(u.x, u.z), bs = -1e9
    for (let i = 0; i < 22 && cells.length; i++) { const c = cells[Math.floor(this.r() * cells.length)], p = this.center(c), ds = s ? Math.hypot(p.x - s.x, p.z - s.z) : 0, v = this.cover(c) * 1.5 + Math.min(ds, 9) * (run ? 1 : .4) - f[c] * (run ? .1 : .15) - (this.units.some(o => o !== u && o.goal === c) ? 9 : 0) + this.r(); if (v > bs) { bs = v; g = c } }
    return g
  }
  // --- Mash’allar, qutqarish va la’nat
  /** Oldini (kamera tomonini) devor to‘smaydigan joylar olinadi.
   *  Mash’allar bir-biridan va ikki tomonning boshlanish joyidan iloji boricha uzoqqa qo‘yiladi. */
  private setLamps(k: number) {
    const m = this.map, a = field(m, m.spawn, false), b = field(m, m.start, false), room = (i: number) => neighbours(m, i).filter(q => a[q] >= 0).length; let L = [...a.keys()].filter(i => a[i] > 5 && b[i] > 5 && room(i) > 2 && a[i + 1] >= 0 && a[i + m.w] >= 0 && i !== m.base); if (!L.length) L = [...a.keys()].filter(i => a[i] > 2); if (!L.length) return
    const gap = new Float32Array(m.w * m.h).fill(1e9); let c = L[Math.floor(this.r() * L.length)]
    for (let i = 0; i < k; i++) { this.lamps.push({ cell: c, near: neighbours(m, c).find(q => a[q] >= 0) ?? c, ...this.center(c), k: 0, lit: false }); for (const q of L) gap[q] = Math.min(gap[q], Math.hypot(q % m.w - c % m.w, ((q / m.w) | 0) - ((c / m.w) | 0))); let g = -1; for (const q of L) if (gap[q] > 2 && (g < 0 || gap[q] > gap[g])) g = q; if (g < 0) return; c = g }
  }
  /** Yashiringan yonida tursa yonadi, quvlovchi tursa o‘chadi. Yetilgan choragi saqlanib qoladi. */
  private kindle(dt: number) {
    const T = n(this.has.lamps!, 'sec'), by = (l: Lamp, u: Unit) => !u.caught && u.dead < 0 && Math.hypot(u.x - l.x, u.z - l.z) < 1.3
    for (const l of this.lamps) if (!l.lit) {
      const L = this.units.filter(u => this.isHider(u) && by(l, u)); if (L.length) { l.k += dt / T * L.reduce((s, u) => s + (u.player >= 0 ? 1 : .5), 0); if (l.k >= 1) { l.k = 1; l.lit = true; this.emit('lamp', l, .5); for (const u of L) if (u.player < 0) u.goal = -1; for (const s of this.units) if (s.ai === 'seek' && this.r() < .5) this.goTo(s, l.near) } }
      else if (l.k > 0 && this.hideT <= 0 && this.units.some(u => this.isSeeker(u) && by(l, u))) l.k = Math.max(Math.floor(l.k * 4 + 1e-6) / 4, l.k - dt / 4)
    }
  }
  /** Xavf yo‘q paytda bot yashiringan ish qiladi: do‘stini qutqaradi yoki mash’al yoqadi. */
  private errand(u: Unit, c: number) {
    if (this.lamps.some(l => !l.lit && l.near === u.goal)) return
    if (this.save && this.r() < .05) { const h = this.units.find(h => h.caught && !this.units.some(s => this.isSeeker(s) && Math.hypot(s.x - h.x, s.z - h.z) < 3.5)); if (h) return this.goTo(u, this.cellAt(h.x, h.z)) }
    if (this.lamps.length && this.r() < .025) { const L = this.lamps.filter(l => !l.lit); if (L.length) return this.goTo(u, L[Math.floor(this.r() * L.length)].near) }
    if (u.goal === c && this.cover(c) < 1) u.goal = -1
  }
  /** La’natni oladi yoki undan qutuladi. */
  private curse(u: Unit, on: boolean) { u.team = (on ? 1 - this.hiderSide : this.hiderSide) as 0 | 1; if (u.ai !== 'player') u.ai = on ? 'seek' : 'hide'; u.speed = 2.35 * (on ? 1 + n(this.has.seek!, 'fast') / 100 : 1); u.goal = -1; u.nav = null; u.think = this.r() * .3; u.busy = 0 }
  /** La’nat o‘yinidagi botlar: egasi eng yaqinini quvadi, qolganlari undan qochadi. Hamma bir-birini biladi. */
  private chase(u: Unit, dt: number) {
    const c = this.cellAt(u.x, u.z), seeker = this.isSeeker(u); u.think -= dt
    if (u.think <= 0) {
      u.think = .3; let t: Unit | null = null, bd = 1e9
      for (const o of this.units) if (o !== u && !o.caught && this.isSeeker(o) !== seeker && !this.on(o, 'vanish')) { const d = Math.hypot(o.x - u.x, o.z - u.z) + (seeker ? (o.safe > 0 ? 6 : 0) + (u.id * 7 + o.id * 3) % 4 - (o.player >= 0 ? Math.max(0, n(this.has.seek!, 'fast') - 8) / 2 : 0) : 0); if (d < bd) { bd = d; t = o } }
      if (seeker) { if (t) this.goTo(u, this.cellAt(t.x, t.z)) } else if (t && bd < 5 && this.hideT <= 0) { u.think = .7; this.goTo(u, this.hideSpot(u, t, true)) } else if (u.goal < 0 || (u.goal === c && this.r() < .06)) this.goTo(u, this.hideSpot(u, t, true))
    }
    if (u.goal < 0 || !u.nav || c === u.goal) { if (seeker && c === u.goal) u.goal = -1; return this.act(u, 'idle') }
    const b = this.next(u.nav, c); if (b < 0) { u.goal = -1; return }
    const p = this.center(b), dx = p.x - u.x, dz = p.z - u.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, u.speed * (u.slow > 0 ? u.chill : 1) * dt / d); this.turn(u, Math.atan2(dx, dz), dt); u.x += dx * k; u.z += dz * k; this.act(u, 'run')
  }
  private passing(dt: number) {
    for (const s of this.units) if (this.isSeeker(s) && s.hold <= 0) { const h = this.units.find(h => this.isHider(h) && !h.caught && h.safe <= 0 && !this.on(h, 'vanish') && !this.on(h, 'shield') && Math.hypot(h.x - s.x, h.z - s.z) < .8); if (!h) continue; this.curse(s, false); this.curse(h, true); s.safe = 2.5; h.hold = 1.4; this.emit('curse', h, .4, undefined, { by: h.player, s: s.player }); return }
    if ((this.fuse -= dt) > 0) return
    let k = 0; for (const s of this.units) if (this.isSeeker(s)) { k++; this.curse(s, false); s.caught = true; s.act = 'sneak'; s.t = 0; this.emit('found', s, .5); if (s.player >= 0) this.fell = true }
    const L = this.units.filter(u => !u.caught); for (let i = 0; i < k && L.length > 1; i++) { const h = L.splice(Math.floor(this.r() * L.length), 1)[0]; this.curse(h, true); this.emit('curse', h, .4, undefined, { by: h.player }) }
    this.fuse = n(this.has.seek!, 'fuse'); this.hideT = 3
  }
  private catching(dt: number) {
    if (this.pass) return this.passing(dt)
    if (this.save) for (const h of this.units) if (h.caught) { const f = this.units.some(o => o !== h && this.isHider(o) && !o.caught && Math.hypot(o.x - h.x, o.z - h.z) < 1.2); h.free = f ? h.free + dt / 1.5 : 0; if (h.free >= 1) { h.caught = false; h.free = 0; h.safe = 3; h.goal = -1; this.emit('power', h, .3, undefined, { by: h.player }) } }
    for (const s of this.units) if (this.isSeeker(s) && s.dead < 0) for (const h of this.units) if (h.team === this.hiderSide && !h.caught && h.safe <= 0 && !this.on(h, 'shield') && Math.hypot(h.x - s.x, h.z - s.z) < .8 && this.sees(s, h)) {
      this.emit('found', h, .5); this.kills++; s.goal = -1
      if (this.has.seek!.p.then === 'join') { h.team = s.team; h.goal = -1; if (h.ai === 'hide') h.ai = 'seek'; h.think = 1; h.busy = 1; const p = this.players[h.player]; if (p) this.fell = true } else { h.caught = true; h.act = 'sneak'; h.t = 0; if (h.player >= 0) this.fell = true }
    }
  }

  private movePlayer(u: Unit, dt: number) {
    const p = this.players[u.player], l = Math.hypot(p.input.x, p.input.z), mv = l > .15, seek = !!this.has.seek
    if (u.hold > 0 || (this.isSeeker(u) && this.hideT > 0)) return this.act(u, 'idle')
    if (mv) { const v = this.pace(u) * (seek && l < .6 ? .45 : Math.min(1, l)) * (this.on(u, 'sprint') ? 1.45 : 1), k = v / l * dt; this.slide(u, p.input.x * k, p.input.z * k); if (u.busy <= 0) { this.turn(u, Math.atan2(p.input.x, p.input.z), dt); this.act(u, seek && l < .6 ? 'sneak' : 'run') } }
    for (const g of this.gems) if (!g.taken && Math.hypot(g.x - u.x, g.z - u.z) < .7) { g.taken = true; this.taken++; this.earn(p, n(this.has.gems!, 'pay')); this.emit('coin', g) }
    if (this.has.hunger) { p.food = Math.max(0, p.food - 100 / n(this.has.hunger, 'len') * dt * (1 - Math.min(80, p.st.fed ?? 0) / 100)); if (!p.food) { u.hp -= n(this.has.hunger, 'hurt') * dt; if (u.hp <= 0) return this.hurt(u, 1, null) } }
    if (this.builds.length && u.hp < u.max && this.nearFire(u)) u.hp = Math.min(u.max, u.hp + 3 * dt)
    if (seek) { if (!mv) this.act(u, u.team === this.hiderSide ? 'sneak' : 'idle'); return }
    if (this.lanes) { const t = this.target(u, p, mv); if (t) { this.turn(u, Math.atan2(t.x - u.x, t.z - u.z), dt); if (u.cd <= 0) { u.cd = this.beat(u); this.strike(u, t) } } if (!mv && u.busy <= 0) this.act(u, 'idle'); return }
    const t = this.foe(u, (isRanged(u.def) ? 4.6 : 1.3) * this.reach(p))
    if (t) { if (u.busy > 0 || !mv) this.turn(u, Math.atan2(t.x - u.x, t.z - u.z), dt); if (u.cd <= 0) { u.cd = Math.max(.2, (isRanged(u.def) ? .7 : .5) * .82 ** this.pow(p, 'swift') / (1 + (p.st.haste ?? 0) / 100) / (u.buff.rage > 0 ? 1.6 : 1)); this.strike(u, t) } }
    else if (!mv && u.busy <= 0 && this.gather(p, u, dt)) return
    if (!mv && u.busy <= 0) this.act(u, 'idle')
  }
  /** Uch yo‘lda zarba oralig‘i. */
  beat(u: Unit) { const p = this.players[u.player]; return Math.max(.3, 1.25 / Math.max(.4, 1 + ((this.stat(u).haste ?? 0) + this.magic.haste(u) + (p?.rushT > 0 ? p.rush * 7 : 0)) / 100) / (u.buff.rage > 0 ? 1.6 : 1)) }
  /** Shu zarba bilan yiqiladimi (oxirgi zarba). */
  lethal(u: Unit, e: Unit) { return e.hp <= u.dmg * (u.buff.dbl > 0 ? 2 : 1) * (1 - Math.min(90, u.def.weapon === 'staff' ? e.def.stats.resist : e.def.stats.armor) / 100) }
  /** Uch yo‘lda kimni uradi: odam tanlagani, bo‘lmasa oxirgi zarbasi yetadigan askar, keyin yaqindagi. Yurayotganda faqat buyruq bilan uradi, shuning uchun qo‘shinni bekorga itarmaydi. */
  private target(u: Unit, p: Player, mv: boolean): Unit | null {
    const R = isRanged(u.def) ? 4.6 : 1.3, ok = (e: Unit) => e.dead < 0 && (!e.fort || this.lanes!.open(e)) && Math.hypot(e.x - u.x, e.z - u.z) - girth(e) < R && this.lanes!.seen(u.team, e), deny = (e: Unit) => e.team === u.team && e.ai === 'lane' && e.hp < e.max * .5
    if (p.want >= 0) { const e = this.units.find(q => q.id === p.want); if (!e || e.dead >= 0 || (e.team === u.team && !deny(e))) p.want = -1; else return ok(e) ? e : null }
    const push = p.hitT > 0; if (!push && (mv || !p.auto)) return null; let t: Unit | null = null, bs = 1e9
    for (const e of this.units) { if (e === u || e.dead >= 0 || (e.team === u.team && !deny(e)) || !ok(e)) continue; const k = !e.fort && !e.kit && this.lethal(u, e), own = e.team === u.team; if (own && !k) continue; const v = Math.hypot(e.x - u.x, e.z - u.z) - (k ? own ? 6 : 12 : 0) - (e.kit ? push ? 9 : 1.5 : 0) + (e.fort ? 2 : 0) + (push && !e.kit ? e.hp / e.max : 0); if (v < bs) { bs = v; t = e } }
    return t
  }
  /** Og‘ir dushman: avval yerda doira ko‘rinadi, qochib ulgursa zarba tegmaydi. */
  private heavy(u: Unit) { return u.team === 1 && !isRanged(u.def) && (u.boss || u.def.stats.damage >= 14) }
  slam(u: Unit, t: Unit) {
    const T = u.boss ? .95 : .7, R = u.boss ? 1.7 : .95, d = Math.hypot(t.x - u.x, t.z - u.z) || 1, k = Math.min(d, u.boss ? 1.2 : .8), p = { x: u.x + (t.x - u.x) / d * k, y: t.y, z: u.z + (t.z - u.z) / d * k }
    u.act = 'attack'; u.t = -(T - .3) ; u.busy = T + .25; u.cd = T + (u.boss ? 1.5 : 1); this.fx.push({ type: 'warn', ...p, s: R, t: T })
    this.later.push({ t: T, fn: () => { if (u.dead >= 0) return; this.emit('boom', p, .1, '#d9b98a'); for (const e of this.units) if (e.team !== u.team && e.dead < 0 && Math.hypot(e.x - p.x, e.z - p.z) < R) this.hurt(e, u.dmg * 1.25, u.team, u, false, 6) } })
  }
  strike(u: Unit, t: Unit) {
    if (u.buff.disarm > 0) return
    const far = isRanged(u.def), a: Act = u.def.weapon === 'bow' ? 'shoot' : u.def.weapon === 'staff' ? 'cast' : 'attack'
    if (u.buff.hide > 0) u.buff.hide = 0; const P = this.lanes ? undefined : this.players[u.player], by = u.player; if (P) { P.chain = P.chainT > 0 ? P.chain % 3 + 1 : 1; P.chainT = 1.3 } const third = !!P && P.chain === 3, arc = P ? 1.5 * this.reach(P) * (third ? 1.2 : 1) : 1.45
    u.act = a; u.t = 0; u.busy = .42; if (P || by >= 0) this.emit(far ? 'shoot' : 'swing', u, .35, undefined, { r: u.rot, s: arc, crit: third, by })
    this.later.push({ t: far ? .34 : .2, fn: () => {
      if (u.dead >= 0) return
      if (far) this.shots.push({ kind: a === 'cast' ? 'magic' : 'arrow', x: u.x, y: u.y + .55, z: u.z, target: t, tx: t.x, ty: t.y + .45, tz: t.z, speed: P || u.kit ? 10 : 6, dmg: u.dmg * (third ? 1.6 : 1), team: u.team, dead: false, from: u, basic: true })
      else if (P) { for (const e of this.units) if (e.team !== u.team && e.dead < 0) { const dx = e.x - u.x, dz = e.z - u.z, d = Math.hypot(dx, dz); if (d < arc + (e.boss ? .4 : girth(e)) && (d < .5 || (dx * Math.sin(u.rot) + dz * Math.cos(u.rot)) / d > (third ? -.3 : .1))) this.hurt(e, u.dmg * (third ? 1.6 : 1), u.team, u, false, third ? 6 : 3) } }
      else if (Math.hypot(t.x - u.x, t.z - u.z) < (u.kit ? 1.7 : 1.2) + girth(t) + (u.boss ? .5 : 0)) this.lanes ? this.blow(u, t, u.dmg, .01) : this.hurt(t, u.dmg, u.team, u, false, 1.5)
    } })
  }
  /** O‘yinchining sumkasida shu xususiyatli buyum bormi. */
  owns(u: Unit | null, id: PropId) { const p = u && this.players[u.player]; return !!p && !!this.lanes && p.items.some(i => this.lib.get(i)?.prop === id) }
  /** Xususiyat tayyor bo‘lsa ishlatadi va qayta tayyorlanishini boshlaydi. */
  fires(u: Unit, id: PropId) { const p = this.players[u.player]; if (!this.owns(u, id) || p.useCd[id] > 0) return false; p.useCd[id] = PROPS[id].cd; return true }
  private basic = false
  /** Uch yo‘lda oddiy zarba: avval kuchaytiradigan, keyin zarbadan chiqadigan xususiyatlar. */
  private blow(u: Unit, t: Unit, d: number, push: number) {
    d = this.magic.before(u, t, d); if (d < 0) return; const p = this.players[u.player]; if (!p?.items.length || t.team === u.team) { this.basic = true; this.hurt(t, d, u.team, u, false, push); this.basic = false; return this.magic.after(u, t, d) }
    const k = ++p.blows; let crit = false; if (!t.fort && t.hp < t.max * .3 && this.owns(u, 'ijro')) d *= 1.5; if (t.fort && k % 3 === 0 && this.owns(u, 'buzgin')) d *= 2; if (t.kit && this.owns(u, 'manakush')) { t.kit.mp = Math.max(0, t.kit.mp - 12); d += 12 } if (u.hp > u.max * .75 && this.owns(u, 'toliqkuch')) d *= 1.2; if (p.edge && this.owns(u, 'tigsehr')) { d *= 1.7; p.edge = false; this.emit('power', t, .2, '#8fd0ff', { by: u.player }) } if (t.kit && this.fires(u, 'nishon')) { crit = true; d *= 2 + (p.st.critx ?? 0) / 100 }
    if (this.owns(u, 'shiddat')) { p.rush = Math.min(6, (p.rushT > 0 ? p.rush : 0) + 1); p.rushT = 3 }
    this.basic = true; this.hurt(t, d, u.team, u, crit, push); this.basic = false; if (!t.fort && this.owns(u, 'yorma')) for (const e of this.near2(u, 1.6, t)) if (e !== t) this.sear(e, d * .4, u); this.magic.after(u, t, d); if (t.dead >= 0 || t.fort) return
    if (this.owns(u, 'eritma')) t.thin = 4; if (this.owns(u, 'gangit') && this.r() < .18) t.stun = Math.max(t.stun, t.boss ? .2 : .8); if (k % 5 === 0 && this.owns(u, 'muzlat')) { t.stun = Math.max(t.stun, t.boss ? .2 : .7); this.emit('nova', t, .1, undefined, { s: .7, by: u.player }) } if (k % 4 === 0 && this.owns(u, 'zanjir')) this.leap(t, u, d * .7, 4)
  }
  private gone(u: Unit) { if (u.wave) { u.wave.left--; u.wave = null } }
  /** src: kim urdi; push: qancha kuch bilan itaradi. Sapchiyotgan o‘yinchiga zarba tegmaydi. */
  hurt(u: Unit, d: number, by: 0 | 1 | 2 | null, src: Unit | null = null, crit = false, push = 0, magic = src?.def.weapon === 'staff') {
    if (u.dead >= 0 || (by !== null && (u.dash > 0 || u.safe > 0))) return; const Z = this.lanes; if (u.player >= 0 && by !== null && !Z) u.safe = .3
    if (Z) { if (u.fort) { if (!Z.open(u)) { this.emit('miss', u, .9); return } d *= Z.soft(u) * (src?.kind === 2 && src.ai === 'lane' ? 2.6 : src?.kit && magic ? .35 : 1) } if (src && src.buff.dbl > 0 && !magic) d *= 2; if (u.ai === 'wild' && src && !u.prey) u.prey = src; if (u.player >= 0) this.players[u.player].recall = 0; if (u.kit && src?.kit && src.team !== u.team) { u.kit.by.set(src.id, this.time); Z.alarm(src, u); u.buff.drink = u.buff.brew = 0 } if (magic && src?.kit && src.team !== u.team && u.buff.pure <= 0 && this.fires(u, 'qaytar')) { u.buff.pure = .4; this.emit('power', u, .2, '#8fe08a', { by: u.player }) } if (magic && u.buff.pure > 0) { this.emit('miss', u, .6, '#ffd98a', { by: u.player }); return } }
    const P = src && this.players[src.player], V = u.player >= 0 || u.kit ? this.stat(u) : null, S = src && (P || src.kit) ? this.stat(src) : null
    // Hususiyatlar: avval qaytarilgan va chap berilgan zarbalar
    if (by !== null && ((u.trait === 'block' && ++u.hits % 4 === 0) || (u.trait === 'dodge' && this.r() < .2) || (u.trait === 'luck' && u.hp < u.max * .35 && this.r() < .5))) { this.emit('miss', u, .6, undefined, { by: u.player }); return }
    if (src) {
      const T = src.trait, far = Math.hypot(u.x - src.x, u.z - src.z)
      if (T === 'eagle' && far > 3) d *= 1.4; else if (T === 'rage') d *= 1 + .7 * (1 - src.hp / src.max); else if (T === 'ambush') { if (this.time - src.last > 3) { d *= 2; crit = true } src.last = this.time } else if (T === 'brawl' || T === 'champ') { const c = this.near2(src, 2.2).filter(e => !e.fort).length; d *= T === 'brawl' ? 1 + Math.min(.48, .08 * c) : c < 2 ? 1.3 : 1 } else if (T === 'hunter') { if (u.boss || u.elite) d *= 1.4 } else if (T === 'reap') { if (u.hp < u.max * .3) d *= 1.6 } else if (T === 'stab') { if (Math.cos(u.rot - Math.atan2(u.x - src.x, u.z - src.z)) > .35) { d *= 1.6; crit = true } } else if ((T === 'twin' || T === 'ram') && push > 0) { src.row++; if (T === 'twin' && src.row % 3 === 0) d *= 2; if (T === 'ram' && src.row % 4 === 0 && !u.fort) { u.stun = Math.max(u.stun, u.boss ? .15 : .7); push += 4 } } else if (T === 'duel') { src.row = src.foe === u.id ? Math.min(5, src.row + 1) : 0; src.foe = u.id; d *= 1 + .1 * src.row }
      if (src.buff.rally > 0) d *= 1.3; let up = 0; for (const l of this.leads) if (l !== src && l.team === src.team && Math.hypot(l.x - src.x, l.z - src.z) < 5) up = Math.max(up, (l.trait === 'lead' ? 20 : 0) + (this.stat(l).lead ?? 0)); if (up) d *= 1 + up / 100
      if (!u.fort) { if (T === 'ember') { u.burn = Math.max(u.burnT > 0 ? u.burn : 0, src.dmg * .2); u.burnT = 3; u.burnBy = src } else if (T === 'sunder') u.thin = 4; else if (T === 'jinx') { if (push > 0 && this.r() < .15) { u.stun = Math.max(u.stun, u.boss ? .2 : 1); this.emit('curse', u, .3, '#b98cff', { by: -1 }) } } else if (T === 'infect') { u.burn = Math.max(u.burnT > 0 ? u.burn : 0, src.dmg * .25); u.burnT = 3; u.burnBy = src; u.chill = u.slow > 0 ? Math.min(u.chill, .8) : .8; u.slow = Math.max(u.slow, 1) } else if (T === 'frost') { u.chill = u.slow > 0 ? Math.min(u.chill, .65) : .65; u.slow = Math.max(u.slow, 1.3) } }
      if (S) { if (S.siege && u.fort) d *= 1 + S.siege / 100; if (S.horde && (u.ai === 'lane' || u.ai === 'wild')) d *= 1 + S.horde / 100; if (S.undead && (u.def.race === 'skeleton' || u.def.race === 'zombie')) d *= 1 + S.undead / 100; if (S.night && this.has.night && this.day < .5) d *= 1 + S.night / 100 }
    }
    if (Z) { if (magic && u.buff.cloak > 0) d *= .5; if (magic && src?.kit && this.fires(u, 'teri')) d *= .5; if (u.hp < u.max * .35 && this.owns(u, 'bardosh')) d *= .7; if (src && !src.fort && Math.hypot(src.x - u.x, src.z - u.z) < 3.2 && this.owns(u, 'nur')) d *= .85 }
    if (u.trait === 'stone' ? u.act === 'idle' : u.trait === 'grit' && u.hp < u.max * .4) d *= u.trait === 'stone' ? .65 : .5; else if (u.trait === 'ward' && (magic || !src)) d *= .55; else if (u.trait === 'mend') u.last = this.time
    if (u.buff.guard > 0) d *= .4; if (u.trait === 'line' && this.units.some(e => e !== u && e.team === u.team && e.dead < 0 && !e.fort && Math.hypot(e.x - u.x, e.z - u.z) < 1.7)) d *= .75
    if (V?.dodge && by !== null && this.r() * 100 < V.dodge) { this.emit('miss', u, .6, undefined, { by: u.player }); return }
    if (src && S && src.kit) {
      if (!crit && S.crit && this.basic && this.r() * 100 < S.crit) { crit = true; d *= 2 + (S.critx ?? 0) / 100; if (this.owns(src, 'qaytim')) src.kit.cd = src.kit.cd.map(x => Math.max(0, x - .7)) } if (push && !u.fort) { if (S.frost) { u.chill = u.slow > 0 ? Math.min(u.chill, 1 - S.frost / 100) : 1 - S.frost / 100; u.slow = Math.max(u.slow, 1.2) } if (S.burn) { u.burn = src.dmg * S.burn / 100; u.burnT = 3; u.burnBy = src } if (S.bolt && this.r() * 100 < S.bolt) this.leap(u, src, d * .6, 3) }
    } else if (P) {
      if (!crit && this.r() < .08 + .12 * this.pow(P, 'luck') + (P.st.crit ?? 0) / 100) { crit = true; d *= 2 + (P.st.critx ?? 0) / 100; this.step1(P, 'crit') }
      if (this.pow(P, 'frost')) { u.chill = u.slow > 0 ? Math.min(u.chill, .5) : .5; u.slow = Math.max(u.slow, 1) }
      if (P.st.frost) { const q = 1 - P.st.frost / 100 * (u.boss ? .5 : 1); u.chill = u.slow > 0 ? Math.min(u.chill, q) : q; u.slow = Math.max(u.slow, 1.2) }
      if (P.st.burn) { u.burn = src.dmg * P.st.burn / 100; u.burnT = 3; u.burnBy = src }
      if (P.st.bolt && push > 1 && this.r() * 100 < P.st.bolt) this.leap(u, src, d * .6, 3)
      if (this.pow(P, 'bolt') && P.chain === 3 && push > 1) this.leap(u, src, d * .5, 1 + this.pow(P, 'bolt'))
    }
    if (src && push > .1 && !u.fort && (!Z || push > 3)) { const x = u.x - src.x, z = u.z - src.z, l = Math.hypot(x, z) || 1, k = push * (u.boss ? .12 : 1) / Math.max(.7, u.def.body.width * (.84 + 1.4 * (charModel(u.def)?.m.wide ?? .114))); u.kx += x / l * k; u.kz += z / l * k }
    if (by !== null) d *= 1 - Math.min(Z ? 75 : V ? 80 : 90, this.ward(u, !!magic)) / 100
    if (Z && by !== null) { d = this.magic.take(u, d, src, this.basic); if (d <= 0) return }
    if (S?.steal && src!.dead < 0 && !(Z && magic)) src!.hp = Math.min(src!.max, src!.hp + Math.min(d, u.hp) * S.steal / 100)
    if (V?.thorns && src && src.team !== u.team && src.dead < 0 && !src.fort) this.sear(src, d * V.thorns / 100, u)
    if (Z && src && src.team !== u.team) {
      if (src.kit && u.kit) src.kit.dealt += Math.min(d, u.hp); if (src.dead < 0) { const q = Math.min(d, u.hp) * ((src.buff.lust > 0 ? .6 : 0) + (magic && !this.basic && this.owns(src, 'donolik') ? .15 : 0)); if (magic && !this.basic && !u.fort && this.owns(src, 'yalov')) { u.burn = Math.max(u.burnT > 0 ? u.burn : 0, 6 + src.kit!.rank * 1.2); u.burnT = 3; u.burnBy = src } if (q) src.hp = Math.min(src.max, src.hp + q) }
      if (u.buff.mirror > 0 && !src.fort) this.sear(src, d, u); if (u.buff.shock > 0 && this.basic && !src.fort && src.dead < 0 && this.r() < .35) { this.fx.push({ type: 'bolt', x: u.x, y: u.y + .6, z: u.z, x2: src.x, y2: src.y + .5, z2: src.z }); this.sear(src, 30 + u.dmg * .6, u); this.basic = false; this.leap(src, u, 20 + u.dmg * .4, 2) }
    }
    if (u.trait === 'plate') d = Math.min(d, u.max * .12)
    if (src && src.dead < 0) { const q = Math.min(d, u.hp) * ((src.trait === 'blood' ? .25 : 0) + (src.buff.rage > 0 ? .2 : 0)); if (q) src.hp = Math.min(src.max, src.hp + q); if (src.team !== u.team && !src.fort && Math.hypot(src.x - u.x, src.z - u.z) < 2.4) { if (u.trait === 'rime') { src.chill = src.slow > 0 ? Math.min(src.chill, .6) : .6; src.slow = Math.max(src.slow, 1.5) } else if (u.trait === 'venom') { src.burn = Math.max(src.burnT > 0 ? src.burn : 0, u.dmg * .25); src.burnT = 3; src.burnBy = u } } if (u.trait === 'thorn' && src.team !== u.team && !src.fort) this.sear(src, d * .25, u); if (src.trait === 'heavy' && push > 0) for (const e of this.near2(src, 1.2, u)) if (e !== u) this.sear(e, d * .4, src) }
    u.hp -= d; u.flash = .8; this.emit('hit', u, .5, undefined, { n: Math.max(1, Math.round(d)), crit, r: src ? Math.atan2(u.x - src.x, u.z - src.z) : 0, by: src ? src.player : -1, s: u.player >= 0 ? 1 : 0 })
    if (u.hp <= 0) this.fall(u, by, src)
  }
  /** Kuyish, olov doirasi va tikan zarari: krit va itarishsiz. */
  sear(u: Unit, d: number, src: Unit | null) { if (u.dead >= 0 || d <= 0 || u.dash > 0) return; u.hp -= d; u.flash = Math.max(u.flash, .3); this.emit('burn', u, .5, undefined, { n: Math.max(1, Math.round(d)), by: src ? src.player : -1 }); if (u.hp <= 0) this.fall(u, src ? src.team : null, src) }
  private fall(u: Unit, by: 0 | 1 | 2 | null, src: Unit | null) {
    if (u.kit && u.buff.reborn > 0) { u.buff.reborn = 0; u.hp = Math.round(u.max * .5); u.safe = .6; u.stun = u.burnT = 0; this.emit('level', u, .2, '#ffe66b', { by: u.player }); for (const e of this.near2(u, 2.6)) this.hurt(e, 60 + u.kit.rank * 8, u.team, u, false, 0, true); this.emit('nova', u, .1, '#ffe66b', { s: 2.6, by: u.player }); return }
    if (u.kit && u.kit.soul > 0) { u.kit.soul = 0; u.hp = u.max; u.kit.mp = u.kit.mmax; u.safe = 2; u.stun = 1.2; u.burnT = 0; this.emit('level', u, .2, undefined, { by: u.player }); this.emit('curse', u, .4, '#ffd98a', { by: -1 }); return }
    if (this.lanes && by !== null && this.fires(u, 'oxirgi')) { u.hp = Math.round(u.max * .35); u.safe = 1; u.stun = u.burnT = 0; this.emit('level', u, .2, '#ffd98a', { by: u.player }); return }
    if (u.trait === 'rise' && !u.risen && by !== null && !this.opt.stress) { u.risen = true; u.hp = Math.max(1, Math.round(u.max * .35)); u.safe = .5; u.busy = .5; u.burnT = 0; this.emit('curse', u, .4, undefined, { by: -1 }); return }
    if (u.trait === 'burst') { const p = { x: u.x, y: u.y, z: u.z }; this.fx.push({ type: 'warn', ...p, s: 1.4, t: .45 }); this.wait(.45, () => { this.emit('boom', p, .3, '#9ad06a'); for (const e of this.near2(u, 1.4, p)) this.hurt(e, u.dmg * 1.6, u.team, u, false, 5, true) }) } else if (u.trait === 'offer') for (const e of this.units) if (e.team === u.team && e !== u && e.dead < 0 && !e.fort && Math.hypot(e.x - u.x, e.z - u.z) < 3) { e.hp = Math.min(e.max, e.hp + e.max * .3); this.emit('heal', e, .2, undefined, { by: -1, s: .7 }) }
    if (src && src.dead < 0 && src.team !== u.team) { if (src.trait === 'feast') src.hp = Math.min(src.max, src.hp + src.max * .2); else if (src.trait === 'grow' && src.row < 10) { src.row++; const q = src.max * .04; src.max += q; src.hp += q } }
    const P = src && this.players[src.player]
    u.hp = 0; u.dead = 0; u.act = 'die'; u.t = 0; this.emit('die', u, .3, u.def.colors.main, { s: u.boss || u.fort ? 2 : 1, by: src ? src.player : -1, r: src ? Math.atan2(u.x - src.x, u.z - src.z) : 0, n: P ? P.combo + 1 : 0 }); if (P && u.team !== src!.team) { P.combo++; P.comboT = 3; this.step1(P, 'kills'); P.best = Math.max(P.best, P.combo); if (this.pow(P, 'drain')) src!.hp = Math.min(src!.max, src!.hp + src!.max * .02 * this.pow(P, 'drain')) } if (by === 0 || by === 1) if (!this.lanes || (u.kit && u.team !== by)) this.score[by]++
    if (this.lanes) { this.magic.slain(u, src); return this.spoils(u, src) }
    if (u.team === 1) { this.kills++; if (this.gun) this.gun.kills++; if (this.has.gold) this.gold += Math.round(n(this.has.gold, 'kill') * u.def.stats.bounty * (u.boss ? 4 : u.elite ? 6 : 1)); this.drop(u) }
    if (this.has.shop && by !== null && u.team !== by) { const k = n(this.has.shop, 'kill') * u.def.stats.bounty * (u.boss ? 8 : u.elite ? 4 : 1); if (this.has.gold) this.gold += Math.round(k * .35); else for (const p of this.players) if (p.side === by) this.earn(p, Math.max(1, p === P ? k * (src!.trait === 'loot' ? 1.5 : 1) : k * .5)) }
    this.gone(u)
    if (u.player >= 0) { this.players[u.player].revive = this.has.hero ? n(this.has.hero, 'revive') : this.has.team ? n(this.has.team, 'back') : 5; this.fell = true }
  }
  /** Uch yo‘lda yengilgandan keyin: oxirgi zarba oltini, yaqindagilar orasida tajriba, yordam va o‘z askarini urib olish. */
  private spoils(u: Unit, src: Unit | null) {
    const L = this.lanes!, g = L.pay(u, src), k = n(this.has.shop ?? { id: '', type: 'shop', p: { kill: 6 } }, 'kill') / 6 * L.T.gold, deny = !!src && src.team === u.team, foe = (u.team === 2 ? src?.team ?? 2 : 1 - u.team) as 0 | 1 | 2, P = src && this.players[src.player]
    if (src?.kit && !deny) { if (u.kit) src.kit.kills++; else if (!u.fort) src.kit.hits++ } if (src?.kit && deny && !u.kit) { src.kit.denies++; this.emit('miss', u, .6, '#c9a0ff', { by: src.player }) }
    if (!deny) for (const e of this.units) if (e.kit && e.team === foe) { const help = e !== src && !!u.kit && this.time - (u.kit.by.get(e.id) ?? -99) < 9; if (help) e.kit.helps++; const p = this.players[e.player], v = (e === src ? g.one * (src!.trait === 'loot' ? 1.5 : 1) : help ? g.one * .4 : 0) + g.all + (e === src && (u.ai === 'lane' || u.ai === 'wild') && this.owns(e, 'ovchi') ? 7 : 0); if ((e === src || help) && u.kit && this.owns(e, 'galaba')) { e.hp = Math.min(e.max, e.hp + e.max * .25); this.emit('heal', e, .2, undefined, { by: e.player, s: 1 }) } if (p && v) { this.earn(p, v * k); if (e === src || help) this.emit('gold', u, .7, undefined, { n: Math.round(v * k * (1 + (p.st.gold ?? 0) / 100)), by: e.player }) } }
    if (P) this.kills++; const near = this.units.filter(e => e.kit && e.team === foe && e.dead < 0 && Math.hypot(e.x - u.x, e.z - u.z) < 6.5); for (const e of near) this.study(e, g.xp * L.T.xp * (deny ? .5 : 1) / near.length)
    if (u.kit) for (const q of this.players) { const e = q.unit; if (e?.kit && e !== u && e.dead < 0 && Math.hypot(e.x - u.x, e.z - u.z) < 7 && this.owns(e, 'ruh')) { e.hp = Math.min(e.max, e.hp + 150); e.kit.mp = Math.min(e.kit.mmax, e.kit.mp + 80); this.emit('heal', e, .2, undefined, { by: e.player, s: 1 }) } }
    if (u.kit) { u.kit.deaths++; u.kit.by.clear() } if (u.fort) { L.fell(u, deny); this.emit('ruin', u, .3) } if (u.boss && src?.kit) { src.kit.soul = L.T.soul; this.emit('level', src, .2, undefined, { by: src.player }) }
    if (u.player >= 0) this.players[u.player].revive = L.back(u)
  }
  /** Tajriba: yetgani zahoti daraja oshadi va bitta mahorat ochkosi beriladi. */
  study(u: Unit, k: number) { const h = u.kit!; h.xp += k; let up = false; while (h.rank < TOP && h.xp >= xpNeed(h.rank)) { h.xp -= xpNeed(h.rank); h.rank++; h.pts++; up = true } if (up) { this.fit(u); this.emit('level', u, .2, undefined, { by: u.player }) } if (up && u.player < 0) this.lanes!.study(u) }
  /** Chaqmoq yaqin dushmanlarga sakraydi. */
  private leap(from: Unit, src: Unit, d: number, k: number) {
    const done = new Set([from]); let a = from
    for (let i = 0; i < k; i++) { let b: Unit | null = null, bd = 2.4; for (const u of this.units) if (u.team !== src.team && u.dead < 0 && !done.has(u)) { const q = Math.hypot(u.x - a.x, u.z - a.z); if (q < bd) { bd = q; b = u } } if (!b) return; this.fx.push({ type: 'bolt', x: a.x, y: a.y + .5, z: a.z, x2: b.x, y2: b.y + .5, z2: b.z }); done.add(b); this.hurt(b, d, src.team, src); a = b }
  }
  private fire(t: Tower, dt: number) {
    t.flash = Math.max(0, t.flash - dt * 4); if (t.hp <= 0) return
    const s = this.stats(t), T = t.def.tower!, p = this.center(t.cell), y = p.y + 1; t.kick = Math.max(0, t.kick - dt * 5); t.cd -= dt
    const f = this.toBase; let best: Unit | null = null, bs = 1e9
    if (t.cd > .12 && t.cd > dt) return
    for (const u of this.units) { if (u.team === 0 || u.dead >= 0) continue; const dx = u.x - p.x, dz = u.z - p.z; if (dx * dx + dz * dz > s.range * s.range) continue; const c = this.cellAt(u.x, u.z), k = t.aim === 'strong' ? -u.hp : t.aim === 'weak' ? u.hp : t.aim === 'near' || u.ai !== 'base' ? dx * dx + dz * dz : f[c] + (t.def.tower!.attack === 'ice' && u.slow > .3 ? 40 : 0); if (k < bs) { bs = k; best = u } }
    if (!best) return
    const a = Math.atan2(best.x - p.x, best.z - p.z); t.rot += Math.atan2(Math.sin(a - t.rot), Math.cos(a - t.rot)) * Math.min(1, dt * 18)
    if (t.cd > 0) return
    t.cd = 1 / s.rate; t.kick = 1; t.rot = a; const at = t.def.tower!.attack
    if (at === 'bolt') {
      let from = { x: p.x, y: y + .25, z: p.z }, cur: Unit | null = best; const done = new Set<Unit>(); this.gun = t
      for (let k = 0; k < T.chain && cur; k++) { this.fx.push({ type: 'bolt', ...from, x2: cur.x, y2: cur.y + .5, z2: cur.z }); this.hurt(cur, s.damage * Math.max(.3, 1 - k * .25), 0, null, false, 0, true); done.add(cur); from = { x: cur.x, y: cur.y + .5, z: cur.z }; let nx: Unit | null = null, nd = 1.9; for (const u of this.units) if (u.team === 1 && u.dead < 0 && !done.has(u)) { const d = Math.hypot(u.x - from.x, u.z - from.z); if (d < nd) { nd = d; nx = u } } cur = nx }
      this.gun = null
    } else { this.emit('shoot', p); this.shots.push({ size: 1.8, kind: at, x: p.x + Math.sin(a) * .3, y, z: p.z + Math.cos(a) * .3, target: best, tx: best.x, ty: best.y + .4, tz: best.z, speed: at === 'cannon' ? 6 : 10, dmg: s.damage, team: 0, dead: false, magic: isMagic(at), splash: T.splash, chill: 1 - T.slow / 100, tower: t }) }
  }
  private fly(s: Shot, dt: number) {
    const aimed = s.team === 1 && s.target?.player >= 0 && !this.lanes // o‘yinchi o‘qdan qochib qutula oladi
    if (s.target.dead < 0 && !aimed) { s.tx = s.target.x; s.ty = s.target.y + .4; s.tz = s.target.z }
    const dx = s.tx - s.x, dy = s.ty - s.y, dz = s.tz - s.z, d = Math.hypot(dx, dy, dz), k = s.speed * dt
    if (d > k) { s.x += dx / d * k; s.y += dy / d * k; s.z += dz / d * k; return }
    s.dead = true; this.gun = s.tower ?? null; if (s.done) { if (s.kind === 'cannon') this.emit('boom', { x: s.tx, y: s.ty, z: s.tz }); return s.done() }
    if (s.kind === 'cannon') { this.emit('boom', { x: s.tx, y: s.ty, z: s.tz }); for (const u of this.units) if (u.team !== s.team && u.dead < 0 && Math.hypot(u.x - s.tx, u.z - s.tz) < (s.splash ?? 1.15)) this.hurt(u, s.dmg, s.team, s.from ?? null, false, s.from ? 4 : 0, false) }
    else if (s.target.dead < 0 && (!aimed || Math.hypot(s.target.x - s.tx, s.target.z - s.tz) < .55)) { if (s.kind === 'ice') { s.target.slow = 1.6; s.target.chill = s.chill ?? .5 } if (this.lanes && s.basic && s.from) this.blow(s.from, s.target, s.dmg, 2); else this.hurt(s.target, s.dmg, s.team, s.from ?? null, false, s.from ? 2 : 0, s.from ? undefined : s.magic) }
    this.gun = null
  }
  private gun: Tower | null = null
  private judge() {
    if (this.opt.stress) return
    const end = (r: 'win' | 'lose') => { if (this.result) return; this.result = r; for (const u of this.units) if (u.dead < 0 && !u.caught && u.team === (r === 'win' ? 0 : 1)) { u.act = 'cheer'; u.t = 0 } }
    // Hamma o‘yinchi yiqilsa (yoki topilsa) "qahramon yiqilsa / topilsa" sharti ishlaydi
    const mine = this.players.filter(p => p.unit && p.side === 0 && !p.gone), out = this.fell && mine.length > 0 && mine.every(p => p.unit!.dead >= 0 || p.unit!.caught || (!this.pass && p.unit!.team !== p.side)); this.fell = false; const gone = this.save ? mine.length > 0 && this.hidden === 0 : out
    for (const b of this.game.blocks) if (b.type === 'lose') { const w = b.p.when; if ((w === 'base' && this.baseMax > 0 && this.baseHp <= 0) || (w === 'hero' && out) || (w === 'caught' && gone) || (w === 'lamps' && this.has.lamps && this.lit >= n(this.has.lamps, 'n')) || (w === 'time' && this.time >= n(b, 'n')) || (w === 'core' && (this.lanes?.cores[0]?.dead ?? -1) >= 0) || (w === 'score' && this.score[1] >= n(b, 'n'))) end('lose') }
    for (const b of this.game.blocks) if (b.type === 'win') {
      const w = b.p.when
      if ((w === 'waves' && this.waves.length > 0 && this.waves.every(q => q.n >= n(q.block, 'count') && !q.queue.length && q.left <= 0)) || (w === 'time' && this.time >= n(b, 'n')) || (w === 'kills' && this.kills >= n(b, 'n')) || (w === 'gems' && this.gems.length > 0 && this.taken >= this.gems.length)
        || (w === 'lamps' && !!this.has.lamps && this.lamps.length > 0 && this.lit >= Math.min(this.lamps.length, n(this.has.lamps, 'n'))) || (w === 'last' && this.pass && this.standing <= 1 && mine.some(p => !p.unit!.caught)) || (w === 'found' && !!this.has.seek && this.hidden === 0) || (w === 'core' && (this.lanes?.cores[1]?.dead ?? -1) >= 0) || (w === 'days' && this.days >= n(b, 'n')) || (w === 'score' && this.score[0] >= n(b, 'n'))) end('win')
    }
  }

  // --- Tarmoq: xona egasi holatni yuboradi, qolganlar shuni ko‘rsatadi
  private items0: (string | null)[] | null = null
  snapshot(full: boolean) {
    const r = (v: number) => Math.round(v * 100) / 100, m = this.map; this.items0 ??= [...m.items]
    return {
      u: this.units.map(u => [u.id, u.def.id, u.team, u.player, r(u.x), r(u.y), r(u.z), r(u.rot), Math.ceil(u.hp), u.max, u.act, r(u.t), r(u.dead), +u.caught, r(u.flash), u.ai, +u.boss, u.elite, +(u.burnT > 0), r(Math.max(0, u.hold)), r(u.free), u.kind, u.super, r(Math.max(0, u.stun)), r(Math.max(0, u.buff.hide)), u.kit ? [u.kit.lv, u.kit.cd.map(r), Math.floor(u.kit.mp), u.kit.mmax, Math.floor(u.kit.xp), u.kit.rank, u.kit.pts, u.kit.kills, u.kit.deaths, u.kit.helps, u.kit.hits, u.kit.denies, Math.ceil(u.kit.soul), r(u.dmg), Math.round(u.kit.dealt), r(u.speed), Object.fromEntries(Object.entries(u.buff).filter(e => e[1] > 0).map(([k, v]) => [k, r(v)])), [r(u.slow), r(u.chill), r(u.thin), r(u.mute)]] as const : 0] as const),
      t: this.towers.map(t => [t.cell, t.def.id, t.level, r(t.rot), t.spent, r(t.kick), Math.ceil(t.hp), t.max, t.aim, t.kills] as const), l: this.lamps.map(l => l.lit ? 1 : Math.min(.99, r(l.k))), f: r(this.fuse), e: this.players.map(p => ({ ...p.eff })), s: this.shots.map(s => [s.kind, r(s.x), r(s.y), r(s.z), r(s.tx), r(s.ty), r(s.tz), s.speed, s.size ?? 1] as const), b: this.builds.map(b => [b.cell, b.kind, r(b.hp), b.max] as const),
      g: this.gems.map(g => +g.taken).join(''), p: this.players.map(p => [p.bag, Math.ceil(p.food), p.level, p.revive, p.xp, p.rank, p.powers, p.offer, p.combo, r(p.dashCd), r(p.spinCd), p.best, r(p.orbit), Math.floor(p.purse), p.items, p.potions, p.quest, p.got, p.gotN, r(p.recall), Math.ceil(p.homeCd), Math.ceil(p.buyCd), p.toFort, [p.stock.heal, p.stock.mana, p.stock.tp, p.stock.ward, p.stock.bird], Object.fromEntries(Object.entries(p.useCd).filter(e => e[1] > 0).map(([k, v]) => [k, r(v)])), p.mail.map(m => ({ ...m, t: r(m.t) }))] as const), y: this.lanes?.wards.map(w => [r(w.x), r(w.y), r(w.z), w.team, Math.ceil(w.t)] as const) ?? [], n: this.lanes ? [this.lanes.n, r(this.lanes.timer), ...this.lanes.glyph.map(Math.ceil), ...this.lanes.glyphCd.map(Math.ceil), ...this.lanes.mega] : null, d: this.drops.map(d => [['xp', 'heart', 'box', 'rune'].indexOf(d.kind), r(d.x), r(d.y), r(d.z), d.rune ?? ''] as const), v: [this.gold, this.baseHp, r(this.time), this.kills, this.taken, r(this.day), r(this.hideT), ...this.score] as number[], w: this.waves.map((w, i) => [w.n, r(w.timer), i ? [] : w.plan.map(d => d.id)] as const), r: this.result,
      i: full ? m.items.map((x, k) => x === this.items0![k] ? -1 : k).filter(k => k >= 0).map(k => [k, m.items[k]] as const) : undefined,
    }
  }
  apply(q: ReturnType<Sim['snapshot']>) {
    const old = new Map(this.units.map(u => [u.id, u]))
    this.units = q.u.flatMap(([id, def, team, player, x, y, z, rot, hp, max, act, t, dead, caught, flash, ai, boss, elite, hot, hold, free, kind, sup, stun, hide, kit]) => {
      const d = this.chars.get(def); if (!d) return []
      const u = old.get(id) ?? Object.assign(this.unit(d, 0, 1, team, ai), { id, x, y, z, rot }); if (Math.hypot(u.x - x, u.z - z) > 2.5) Object.assign(u, { x, y, z })
      if (u.act !== act || Math.abs(u.t - t) > .35) u.t = t
      if (kit) { const h = u.kit ??= newHero(); [h.lv, h.cd, h.mp, h.mmax, h.xp, h.rank, h.pts, h.kills, h.deaths, h.helps, h.hits, h.denies, h.soul, u.dmg, h.dealt, u.speed] = [[...kit[0]], [...kit[1]], kit[2], kit[3], kit[4], kit[5], kit[6], kit[7], kit[8], kit[9], kit[10], kit[11], kit[12], kit[13], kit[14], kit[15]]; const B = kit[16] as Record<string, number>; for (const k in u.buff) u.buff[k as keyof Unit['buff']] = B[k] ?? 0; [u.slow, u.chill, u.thin, u.mute] = kit[17] }
      return [Object.assign(u, { team, player, hp, max, act, dead, caught: !!caught, flash: Math.max(flash, u.flash), ai, boss: !!boss, elite, burnT: hot, hold, free, kind, super: sup, stun, buff: { ...u.buff, hide }, net: [x, y, z, rot] })]
    })
    this.players.forEach((p, i) => { p.unit = this.units.find(u => u.player === i) ?? null; const s = q.p[i]; if (s) [p.bag, p.food, p.level, p.revive, p.xp, p.rank, p.powers, p.offer, p.combo, p.dashCd, p.spinCd, p.best, p.orbit, p.purse, p.items, p.potions, p.quest, p.got, p.gotN, p.recall, p.homeCd, p.buyCd, p.toFort] = [...s].slice(0, 23) as unknown as [Player['bag'], number, number, number, number, number, Player['powers'], PowerId[], number, number, number, number, number, number, string[], number, Quest | null, string, number, number, number, number, number]; if (s) { const [h, m, t, w, b] = s[23]; p.stock = { heal: h, mana: m, tp: t, ward: w, bird: b }; p.useCd = { ...s[24] } as Record<string, number>; p.mail = s[25].map(x => ({ ...x })); p.st = this.sum(p) } })
    this.drops = q.d.map(([k, x, y, z, rune]) => ({ kind: (['xp', 'heart', 'box', 'rune'] as const)[k], rune: (rune || undefined) as RuneId | undefined, x, y, z, vx: 0, vz: 0, t: 1 }))
    this.towers = q.t.flatMap(([cell, id, level, rot, spent, kick, hp, max, aim, kills]) => { const def = this.assets.get(id); return def ? [{ cell, def, level, rot, spent, kick, hp, max, aim, kills, flash: 0, cd: 0 }] : [] }); this.builds = q.b.map(([cell, kind, hp, max]) => ({ cell, kind, hp, max }))
    this.shots = q.s.map(([kind, x, y, z, tx, ty, tz, speed, size]) => ({ kind, x, y, z, tx, ty, tz, speed, size, target: this.units[0], dmg: 0, team: 0 as const, dead: false }))
    q.l.forEach((k, i) => { const l = this.lamps[i]; if (l) { l.k = k; l.lit = k === 1 } }); this.fuse = q.f; q.e.forEach((e, i) => { if (this.players[i]) this.players[i].eff = e })
    this.gems.forEach((g, i) => (g.taken = q.g[i] === '1')); const [gold, hp, time, kills, taken, day, hideT, a, b] = q.v; Object.assign(this, { gold, baseHp: hp, time, kills, taken, day, hideT, score: [a, b], result: q.r })
    this.waves.forEach((w, i) => { if (q.w[i]) { [w.n, w.timer] = q.w[i]; if (!i) w.plan = q.w[i][2].flatMap(d => this.chars.get(d) ?? []) } })
    if (q.n && this.lanes) { const L = this.lanes, N = q.n; L.n = N[0]; L.timer = N[1]; L.glyph = [N[2], N[3]]; L.glyphCd = [N[4], N[5]]; L.mega = [N[6], N[7]]; L.wards = q.y.map(([x, y, z, team, t]) => ({ x, y, z, team, t })) }
    this.blocked.fill(0); for (const t of [...this.towers, ...this.builds]) this.blocked[t.cell] = 1; if (this.lanes) { for (const u of this.units) { const f = this.lanes.forts.find(q => q.id === u.id); if (f) u.fort = f.fort; if (u.fort && u.dead < 0) this.blocked[u.fort.cell] = 1 } this.lanes.forts = this.units.filter(u => u.fort); this.lanes.cores = [0, 1].map(t => this.lanes!.forts.find(u => u.team === t && u.fort!.tier === 5)!) }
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
