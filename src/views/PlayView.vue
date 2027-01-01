<script setup lang="ts">
import { ArrowUp, ChevronRight, FastForward, Hammer, Pause, Play, RotateCcw, SlidersHorizontal, X } from '@lucide/vue'
import * as THREE from 'three'
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import GIcon, { type IconId } from '../components/GIcon.vue'
import StageHost from '../components/StageHost.vue'
import LanesHud from '../components/LanesHud.vue'
import MiniMap from '../components/MiniMap.vue'
import LanesShop from '../components/LanesShop.vue'
import UnitCard from '../components/UnitCard.vue'
import ShopPanel from '../components/ShopPanel.vue'
import TowerInfo from '../components/TowerInfo.vue'
import HeroPick from '../components/HeroPick.vue'
import UiSeg from '../components/UiSeg.vue'
import ScoreTable from '../components/ScoreTable.vue'
import QuickSettings from '../components/QuickSettings.vue'
import FullButton from '../components/FullButton.vue'
import UiButton from '../components/UiButton.vue'
import UiModal from '../components/UiModal.vue'
import { find, gameFrom, TEMPLATES } from '../domain/blocks'
import { DIFFS, heroesOf, launch, modesOf, needsHero } from '../domain/launch'
import { starterAssets } from '../domain/assets'
import { starterCharacters } from '../domain/characters'
import { TRAITS, traitOf } from '../domain/traits'
import { advise, POTION, QUESTS, quote, SKILLS, skillOf, TRICKS, trickOf, type Quest, type ShopTab, type TrickId, type UseId } from '../domain/items'
import { itemPicture } from '../engine/pictures'
import { DASH_CD, POWERS, type PowerId } from '../domain/powers'
import { aimed } from '../domain/spells'
import { AIMS, Sim, type AimId, type Cmd, type Fx, type Tower } from '../domain/sim'
import type { AssetDef, CharacterDef } from '../domain/types'
import { kitOf, RUNES, type RuneId, type KitSkill } from '../domain/kit'
import SkillIcon from '../components/SkillIcon.vue'
import { isRanged } from '../domain/characters'
import { pickPoint, Walker } from '../domain/walk'
import { clone } from '../domain/util'
import { GameScene } from '../engine/gameScene'
import { whenReady } from '../engine/models'
import { fitMap, mapCamera } from '../engine/mapCamera'
import { MouseLock } from '../engine/mouseLock'
import { stage } from '../engine/stage'
import { ILOVA } from '../engine/ilova'
import { OYNA, TUT } from '../engine/saqla'
import { ST } from '../engine/style'
import { music, play, setCombo } from '../engine/sound'
import { assetThumb, characterThumb } from '../engine/thumbs'
import { useNet } from '../stores/net'
import { useStudio } from '../stores/studio'

const net = useNet(), online = !!net.start, guest = online && net.role === 'guest', me = net.start?.me ?? 0
const s = useStudio(), sim = shallowRef<Sim>(), paused = ref(false), speed = computed({ get: () => online ? 1 : s.data.settings.speed ?? 1, set: v => { s.data.settings.speed = v } }), armed = ref<AssetDef | null>(null), cell = ref(-1), sel = shallowRef<Tower | null>(null), stick = reactive({ x: 0, y: 0, ax: 0, ay: 0, used: false })
const hud = reactive({ gold: 0, base: 0, baseMax: 0, hp: 0, hpMax: 0, wave: 0, waves: 0, next: -1, gems: 0, gemMax: 0, time: 0, kills: 0, foes: 0, fps: 0, revive: 0, result: '' as '' | 'win' | 'lose', limit: -1, level: 0, cost: -1, refund: 0, dmg: 0, thp: 0, tmax: 0, fix: 0, early: 0, wood: 0, stone: 0, food: 0, eat: 100, arm: 1, armCost: -1, wallOk: false, fireOk: false, days: 0, day: 1, hideT: 0, hidden: 0, seeker: false, caught: false, a: 0, b: 0, offer: [] as PowerId[], xp: 0, need: 0, rank: 0, combo: 0, best: 0, dash: 0, spin: 0, boss: 0, bossMax: 0, bossName: '', powers: {} as Partial<Record<PowerId, number>>, bag: [] as string[], potions: 0, tip: { goal: '', buy: '' }, tipPay: 0, near: 0, quest: null as Quest | null, got: '', gotN: 0, skill: 'spin' as keyof typeof SKILLS | TrickId, fuse: 0, standing: 0, lit: 0, lamps: 0, mine: 0, theirs: 0, prep: 0, clock: 0, recall: 0, homeCd: 0, home: false, canShop: true, tick: 0, aim: 'first' as AimId, tk: 0 })
const goal = ref(''), open = ref(false), big = ref(false), wideMap = matchMedia('(min-width: 1024px)').matches, bigW = Math.min(innerWidth - 40, (innerHeight - 60) / .62, 560)
const faster = () => { speed.value = speed.value === 1 ? 2 : speed.value === 2 ? 4 : 1 }, cool = (k: number) => ({ background: `conic-gradient(rgb(12 17 14 / .72) ${k * 360}deg, transparent 0)` })
/** Ekran o‘rtasidagi qisqa xabar: to‘lqin, boshliq, daraja. */
const banner = reactive({ id: 0, text: '', sub: '', bad: false }); let bt = 0
function shout(text: string, sub = '', bad = false) { Object.assign(banner, { id: banner.id + 1, text, sub, bad }); clearTimeout(bt); bt = window.setTimeout(() => (banner.text = ''), 2000) }
/** Mukofot olingan joydan hisoblagichga uchib boradi. */
interface Fly { id: number; i: IconId; x: number; y: number; to: string }
const flies = ref<Fly[]>([]), seen = shallowRef<{ stars: number; best: boolean }>({ stars: 0, best: false }); let flyId = 0
function loot(i: IconId, to: string, x: number, y: number, z: number) {
  if (flies.value.length > 9 || document.hidden) return
  V.set(x, y, z).project(stage.camera); const f = { id: ++flyId, i, to, x: (V.x + 1) * stage.w / 2, y: (1 - V.y) * stage.h / 2 }; flies.value.push(f)
  setTimeout(() => { flies.value = flies.value.filter(q => q.id !== f.id) }, 620)
}
const land = (el: Element, f: Fly) => { const to = document.querySelector(`[data-c=${f.to}]`)?.getBoundingClientRect(); if (!to) return; const e = el as HTMLElement, dx = to.left + 14 - f.x, dy = to.top + 14 - f.y; e.animate([{ transform: 'translate(-50%,-50%) scale(.5)' }, { transform: `translate(-50%,-50%) translate(${dx * .1}px, ${dy * .1 - 46}px) scale(1.25)`, offset: .35 }, { transform: `translate(-50%,-50%) translate(${dx}px, ${dy}px) scale(.8)` }], { duration: 600, easing: 'ease-in', fill: 'both' }) }
const talent = computed(() => hud.skill in TRICKS ? TRICKS[hud.skill as TrickId] : SKILLS[hud.skill as keyof typeof SKILLS]), list = ref(false)
const starts = ref(0); let scene: GameScene | undefined, cam: ReturnType<typeof mapCamera>, tick = 0, acc = 0
const walker = new Walker(); let holdT = 0, holdAt: { x: number; y: number } | null = null
const keys = new Set<string>(), clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`

// Sinov: bir vaqtning o‘zida qancha personaj silliq yurishini o‘lchaydi
const STEPS = [50, 100, 200, 300], bench = reactive({ i: -1, t: 0, frames: 0, res: [] as { n: number; fps: number }[], done: false })

function start() {
  scene?.dispose(); let S: Sim, assets = s.assetMap, look
  if (s.stress) {
    const a = starterAssets(), g = gameFrom(TEMPLATES[0], { assets: a, characters: starterCharacters() }); assets = new Map(a.map(x => [x.id, x])); look = assets.get('castle')
    S = new Sim(g, new Map(starterCharacters().map(c => [c.id, c])), assets, { stress: STEPS[0] }); let k = 0
    for (let c = 0; c < g.map.w * g.map.h && S.towers.length < 14; c++) if (S.canBuild(c) && c % 5 === 0) S.build(c, a.filter(x => x.tower)[k++ % 4], true)
    Object.assign(bench, { i: 0, t: 0, frames: 0, res: [], done: false }); stage.adaptive = false
  } else if (net.start) {
    const m = net.start, g = clone(m.game); assets = new Map(m.assets.map(a => [a.id, a])); const b = g.blocks.find(x => x.type === 'base'); look = b && (assets.get(b.p.look as string) ?? m.assets.find(a => a.kind === 'castle'))
    S = new Sim(g, new Map(m.chars.map(c => [c.id, c])), assets, { seed: m.seed, seats: m.seats, draft: true }); stage.adaptive = true
  } else { const g = clone(s.run ?? launch(s.game, s.choice)); look = s.baseLook(g); assets = new Map(g.assets.map(a => [a.id, a])); S = new Sim(g, new Map(g.characters.map(c => [c.id, c])), assets, { seed: (Math.random() * 1e6) | 0, draft: true, ...(find(g, 'lanes') && { seats: [{ name: '', side: s.choice.side ?? 0 }] }) }); stage.adaptive = true }
  sim.value = S; starts.value++; dress = () => new GameScene(S, assets, look, { player: me, side: S.players[me]?.side ?? 0, sound: true }); scene = dress(); sent = []; ended = false; walker.stop(); if (import.meta.env.DEV) Object.assign(window, { sim: S }); armed.value = null; cell.value = -1; sel.value = null; paused.value = false; shop.value = list.value = false; open.value = big.value = false; goal.value = ''; hud.home = mart.value = false; eyed.value = -1; hud.gotN = 0; aiming.value = -1; raid = null; armedA.value = false; freeCam.value = whither.value = false; was = { rank: 1, soul: false, mega: 0 }; stick.used = (s.data.settings.tips ?? 0) > 4; hud.result = ''; fitted = 0; sync()
}
/** Qahramon tanlash oynasi. Uch yo‘lda jang soati yurib turadi (yakka o‘yinda kutadi), boshqa o‘yinlar tanlangach boshlanadi. */
const draft = shallowRef<CharacterDef[]>([]), busy = ref(false), chooser = ref<InstanceType<typeof HeroPick>>()
function offer() { if (s.stress || !unit()) return; const S = sim.value!; if (online ? S.lanes : needsHero(s.game, s.choice.mode)) { const L = heroesOf(net.start ? { ...S.game, characters: net.start.chars } : S.game); if (L.length > 1) draft.value = L } }
async function hero(id: string) {
  const S = sim.value!, d = draft.value.find(c => c.id === id); if (!d || busy.value) return; busy.value = true; await whenReady([d], stage.quality.hi); busy.value = false; if (sim.value !== S) return; draft.value = []
  if (!online) s.choose({ hero: id }); if (S.lanes) { act({ t: 'hero', id }); freeCam.value = false; fit() } else if (!online) { s.run = launch(s.game, s.choice); start() }
}
/** O‘yin ichida uslub almashsa, faqat ko‘rinish qayta quriladi: jang o‘z joyidan davom etadi. */
let dress: (() => GameScene) | undefined
watch(() => ST.anime, () => { if (scene && dress) { scene.dispose(); scene = dress() } })
let fitted = 0, sent: Fx[] = [], sendT = 0, snaps = 0, ended = false, lastIn = '', dirty = true
/** Xarita chetida ekranning yarmi bo‘sh qolmasin: kamera biroz o‘rtaga suriladi. */
/** O‘yin boshidagi kamera kengligi: yaqinlashtirish chegarasi shundan olinadi */
let z0 = 11
const look2 = (u: { x: number; z: number }) => { const m = sim.value!.map; const k = Math.min(.26, (stage.w < stage.h ? 1.6 : 2.6) / Math.max(1, Math.hypot(m.w / 2 - u.x, m.h / 2 - u.z))); return { x: u.x + (m.w / 2 - u.x) * k, z: u.z + (m.h / 2 - u.z) * k + (pc.value ? stage.size * .125 : 0) } }
const mine = () => sim.value!.players[me], unit = () => mine()?.unit ?? null
/** O‘yinchining har bir amali shu yerdan o‘tadi: yakka o‘yinda darhol, mehmonda xona egasiga yuboriladi. */
function act(c: Cmd) { if (guest) { net.up({ k: 'cmd', c }); return true } const ok = sim.value!.command(me, c); if (!ok) play('no'); sync(); return ok }
function fit() {
  const S = sim.value!, m = S.map; fitMap(m.w, m.h, !unit(), { bottom: !S.towerSet.length ? 0 : stage.h < 460 ? 60 : 165, left: 0 }, m.flat)
  const u = unit(); if (u) { stage.size = Math.min(12.8, Math.max(8.2, 6.3 * stage.h / stage.w)) * (!sim.value!.map.flat ? 1 : pc.value ? 1.34 : 1.2); z0 = stage.size; const v = look2(u); stage.target.set(v.x, u.y + .4, v.z) }
}
/** Yulduzlar: yutsa bitta, qancha sog‘ qolsa shuncha ko‘p. */
function finish() {
  const S = sim.value!, u = unit(), r = S.lanes ? hud.mine / 100 : S.baseMax ? S.baseHp / S.baseMax : u && !S.has.seek ? Math.max(0, u.hp) / u.max : 1
  const stars = hud.result !== 'win' ? 0 : r >= .75 ? 3 : r >= .35 ? 2 : 1; seen.value = { stars, best: !online && !s.stress && s.record(stars, Math.floor(S.time), S.kills) }
}
function sync() {
  const S = sim.value!, w = S.waveInfo, h = unit(), t = sel.value, p = mine()
  if (p) { const W = S.cost('wall'), F = S.cost('fire'), k = S.weaponCost(p); Object.assign(hud, { ...p.bag, eat: Math.round(p.food), arm: p.level, armCost: k, wallOk: p.bag.wood >= W.wood, fireOk: p.bag.wood >= F.wood && p.bag.stone >= F.stone, seeker: !!h && S.isSeeker(h), caught: !!h?.caught }) }
  if (p) { const b = S.units.find(u => u.boss && u.dead < 0 && (!S.lanes || (h && Math.hypot(u.x - h.x, u.z - h.z) < 7))); Object.assign(hud, { offer: p.offer, xp: p.xp, need: S.need(p), rank: p.rank, combo: p.combo, best: p.best, dash: p.dashCd / DASH_CD, skill: !h ? 'spin' : S.has.seek ? trickOf(h.def, S.isSeeker(h)) : skillOf(h.def), quest: p.quest && { ...p.quest }, got: p.got, gotN: p.gotN, potions: p.potions, powers: { ...p.powers }, boss: b ? b.hp : 0, bossMax: b?.max ?? 0, bossName: b?.def.name ?? '' }); setCombo(p.combo); hud.spin = h ? p.spinCd / talent.value.cd : 0
    if (S.has.shop && h) { if (hud.bag.join() !== p.items.join()) { hud.bag = [...p.items]; if (goal.value && p.items.includes(goal.value)) goal.value = '' } const own = S.lanes ? S.owned(p).list : p.items; hud.tip = advise(S.lib, own, S.cash(p), h.def, goal.value); hud.tipPay = hud.tip.buy ? quote(S.lib, own, hud.tip.buy).pay : 0; if (S.lanes) { hud.home = h.dead < 0 && S.atShop(p); hud.canShop = S.canShop(p); if (!hud.canShop) hud.tip = { ...hud.tip, buy: '' } } } }
  if (hud.next >= 0) foes.value = S.forecast.slice(0, 5)
  Object.assign(hud, { days: S.days, day: S.day, hideT: Math.ceil(S.hideT), hidden: S.has.seek ? S.pass ? S.standing : S.hidden : 0, fuse: S.pass ? Math.ceil(S.fuse) : 0, lit: S.lit, lamps: S.has.lamps ? Math.min(S.lamps.length, Number(S.has.lamps.p.n)) : 0, aim: t?.aim ?? 'first', tk: t?.kills ?? 0, a: S.score[p?.side ?? 0], b: S.score[1 - (p?.side ?? 0)] })
  if (S.lanes) { const q = p?.side ?? 0, C = S.lanes.cores, pc = (t: number) => C[t] ? Math.ceil(Math.max(0, C[t].hp) / C[t].max * 100) : 0; Object.assign(hud, { mine: pc(q), theirs: pc(1 - q), prep: S.lanes.n ? 0 : Math.ceil(S.lanes.timer), clock: Math.floor(S.lanes.age), recall: p?.recall ?? 0, homeCd: Math.ceil(p?.homeCd ?? 0), need: 0, tick: hud.tick + 1 }) }
  const win = S.game.blocks.find(b => b.type === 'win' && b.p.when === 'time'), lose = S.game.blocks.find(b => b.type === 'lose' && b.p.when === 'time'), lim = win ?? lose
  Object.assign(hud, { gold: Math.floor(p ? S.cash(p) : S.gold), base: S.baseHp, baseMax: S.baseMax, hp: Math.ceil(h?.hp ?? 0), hpMax: h?.max ?? 0, wave: w?.n ?? 0, waves: w?.of ?? 0, next: w ? Math.ceil(w.next) : -1, gems: S.taken, gemMax: S.gems.length, time: Math.floor(S.time), kills: S.kills, foes: S.enemies, fps: Math.round(stage.fps), revive: h && h.dead >= 0 ? Math.ceil((p?.revive ?? 0) - h.dead) : 0, result: !S.result ? '' : (S.result === 'win') === (p?.side !== 1) ? 'win' : 'lose', limit: lim ? Math.max(0, Number(lim.p.n) - S.time) : -1, level: t?.level ?? 0, cost: t ? S.upgradeCost(t) : -1, refund: t ? S.refund(t) : 0, dmg: t ? Math.round(S.stats(t).damage) : 0, thp: t ? Math.ceil(t.hp) : 0, tmax: t?.max ?? 0, fix: t ? S.repairCost(t) : 0, early: S.has.gold ? S.early : 0 })
}
const shop = ref(false), hasShop = computed(() => !!sim.value?.has.shop && hud.hpMax > 0 && !s.stress), mini = ref<InstanceType<typeof MiniMap>>(), mini2 = ref<InstanceType<typeof MiniMap>>()
/** Tanlov yoki do‘kon ochiq turganda yakka o‘yin kutib turadi. */
const halt = computed(() => !online && (hud.offer.length > 0 || shop.value || list.value || draft.value.length > 0)), foes = shallowRef<Sim['forecast']>([])
watch(() => (shop.value && lanes.value && !hud.result) || draft.value.length > 0, v => { stage.still = v })
function buy(id: string) { if (!id) return; if (!act({ t: 'buy', id })) return s.say(hud.canShop ? 'Oltin yetmaydi yoki sumka to‘la' : AFAR) }
const AFAR = 'Do‘kon uyda. Uyga qayting yoki uydan kuryer qush oling'
/** Uch yo‘lda do‘kon uyda ochiladi; kuryer qushi bor odam uzoqdan ham ochadi. */
function openShop(tab: ShopTab = 'asos') { if (shop.value) { shop.value = false; return } shopTab.value = tab; if (lanes.value && !hud.canShop) { s.say(AFAR); return } shop.value = true }
/** Uyga kirganda pastdagi jang tugmalari o‘rniga do‘kon ikonkalari chiqadi. Yaqinga raqib kelsa, jang tugmalari qaytadi. */
const mart = ref(false), shopTab = ref<ShopTab>('asos')
watch(() => hud.home, at => { mart.value = at && lanes.value && !s.stress })
watch(() => hud.canShop, can => { if (!can && lanes.value) shop.value = false })
watch(() => hud.tick, () => { const u = unit(), S = sim.value!; if (mart.value && u && S.units.some(e => e.team === 1 - mine().side && !e.fort && e.dead < 0 && Math.hypot(e.x - u.x, e.z - u.z) < 7)) mart.value = false })
/** Xususiyatlari ko‘rsatilayotgan jonzot raqami. */
const eyed = ref(-1), eyedOn = computed(() => { void hud.tick; const u = eyed.value >= 0 ? sim.value?.units.find(q => q.id === eyed.value) : null; return !!u && u.dead < 0 && sim.value!.shows(unit(), mine().side, u) })
// --- Uch yo‘l jangi: mahoratni mo‘ljalga olish, erkin kamera
const panel = ref<InstanceType<typeof LanesHud>>(), store = ref<InstanceType<typeof LanesShop>>()
const lanes = computed(() => !!sim.value?.lanes), pc = computed(() => lanes.value && wideMap), fine = matchMedia('(any-pointer: fine)').matches, mouse = computed(() => pc.value && fine), tapM = computed(() => mouse.value || s.control === 'tap'), aiming = ref(-1), freeCam = ref(false), whither = ref(false), KEYS = computed(() => tapM.value ? ['Q', 'W', 'E', 'R'] : ['Q', 'E', 'R', 'F']); let ptr = { x: 0, y: 0, on: false }
/** Ekran chetidan surish: sichqoncha panel yoki tugma ustida bo‘lsa ham ishlaydi. */
const edge = { x: 0, y: 0, on: false }, edgeMove = (e: PointerEvent) => { edge.x = e.clientX; edge.y = e.clientY; edge.on = e.pointerType === 'mouse' }, edgeOut = () => { if (!TUT) edge.on = false }
const spellAt = (i: number) => { const u = unit(); return u?.kit ? sim.value!.magic.spell(u, i) : undefined }, skillAt = (i: number) => { const u = unit(); return u ? kitOf(u.def).skills[i] : undefined }, spotAt = (x: number, y: number) => { const r = stage.ray(x, y); return pickPoint(sim.value!.map, r.origin, r.direction) }
/** Nega ishlamaganini aytadi: mana kammi, tayyor emasmi, uzoqmi. */
function castNow(i: number, at?: { x: number; z: number }) {
  const u = unit(), h = u?.kit, k = skillAt(i); if (!u || !h || !k || u.dead >= 0) return; aiming.value = -1; if (scene) scene.aim = null
  if (!k.spell) return s.say(`${k.name} doim ishlab turadi`); if (!h.lv[i]) return s.say('Avval + tugmasi bilan o‘rganing'); if (h.cd[i] > 0) return play('no'); if (h.mp < k.mana) return s.say('Mana yetmaydi')
  if (!act({ t: 'cast', i, ...(at && { x: at.x, z: at.z }) })) s.say(k.spell?.aim === 'leap' ? 'U tomonda bo‘sh joy yo‘q' : k.spell?.aim === 'all' ? 'Hozir tirik raqib qahramon yo‘q' : 'Nishon uzoqda')
}
/** Kompyuterda: tugma bosilsa sichqoncha turgan joyga, paneldan bosilsa keyingi bosilgan joyga. */
function castKey(i: number) { armedA.value = false; castNow(i, ptr.on ? spotAt(ptr.x, ptr.y) ?? undefined : undefined) }
function castBtn(i: number) { const sp = spellAt(i); if (pc.value && sp && unit()!.kit!.lv[i] && aimed(sp).on) { aiming.value = aiming.value === i ? -1 : i; if (aiming.value < 0) scene!.aim = null; return } castNow(i) }
function aimAt(i: number, dx: number, dy: number) { const u = unit(), sp = spellAt(i); if (!u || !sp || !u.kit!.lv[i]) return; const A = aimed(sp), R = A.R || 4, q = Math.min(1, Math.hypot(dx, dy) / 62), l = Math.hypot(dx, dy) || 1, a = stage.yaw, X = dx / l, Y = -dy / l; scene!.aim = { x: u.x + (Math.cos(a) * X - Math.sin(a) * Y) * q * R, z: u.z + (-Math.sin(a) * X - Math.cos(a) * Y) * q * R, r: A.r, R } }
function loose(i: number, fire: boolean) { const a = scene?.aim; if (scene) scene.aim = null; if (a && fire) castNow(i, a) }
function learn(i: number) { if (act({ t: 'learn', i })) play('power') }
/** Hujum buyrug‘i (A): keyingi chap bosish nishonni yoki yurib boriladigan joyni tanlaydi. raid – yo‘lda uchragan raqib bilan jang qilib boriladigan joy. */
const armedA = ref(false); let raid: { x: number; z: number } | null = null, raidT = 0
watch([armedA, aiming], () => { if (armedA.value || aiming.value >= 0) whither.value = false; point() }); watch(whither, w => { if (w) { armedA.value = false; aiming.value = -1; if (scene) scene.aim = null } point() })
const CUR = (svg: string, x: number, y: number, or: string) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='32' height='32' fill='none' stroke-linecap='round'>${svg}</svg>`)}") ${x} ${y}, ${or}`
const ring = (c: string) => CUR(['#0c110e|5', c + '|2.4'].map(q => { const [k, w] = q.split('|'); return `<g stroke='${k}' stroke-width='${w}'><circle cx='16' cy='16' r='9'/><path d='M16 2v8M16 22v8M2 16h8M22 16h8'/></g>` }).join(''), 16, 16, 'crosshair')
const arrow = (c: string) => CUR(`<path d='M5 3l6 21 4.4-8.6L24 11z' fill='${c}' stroke='#0c110e' stroke-width='2' stroke-linejoin='round'/>`, 5, 3, 'default')
const curEl = ref<HTMLElement>(), tipEl = ref<HTMLElement>(); let lock: MouseLock | undefined
const gate = CUR([`<ellipse cx='16' cy='21' rx='12' ry='6' stroke='#0c110e' stroke-width='5'/><path d='M16 3v14M10 12l6 6 6-6' stroke='#0c110e' stroke-width='6' stroke-linejoin='round'/>`, `<ellipse cx='16' cy='21' rx='12' ry='6' stroke='#6fd0ff' stroke-width='2.4'/><path d='M16 3v14M10 12l6 6 6-6' stroke='#e6f7ff' stroke-width='2.8' stroke-linejoin='round'/>`].join(''), 16, 21, 'crosshair')
const CURS = { tp: gate, hit: ring('#ff6a50'), aim: ring('#c4dd84'), foe: arrow('#ff6a50'), plain: arrow('#f2f5ea') }
/** Sichqoncha ko‘rinishi: hujum nishoni, mahorat mo‘ljali, raqib ustida qizil. */
function point(foe = false, item = false) { const c = whither.value && mouse.value ? CURS.tp : armedA.value ? CURS.hit : aiming.value >= 0 ? CURS.aim : mouse.value ? foe ? CURS.foe : CURS.plain : foe || item ? 'pointer' : ''; if (stage.canvas.style.cursor !== c) stage.canvas.style.cursor = c; const m = /^url\("(.+?)"\) (\d+) (\d+)/.exec(c), q = curEl.value?.style; if (m && q) { q.backgroundImage = `url("${m[1]}")`; q.margin = `-${m[3]}px 0 0 -${m[2]}px` } }
/** Sichqoncha qachon o‘yin ichida ushlab turiladi: qahramon tanlash va jangda, pauza va natijada erkin. TUT bo‘lsa, buni Windows yordamchisi doim qiladi. */
const tight = computed(() => mouse.value && !TUT && s.data.settings.lock !== false && !paused.value && !hud.result && !!sim.value)
watch(tight, t => { if (t) lock?.ask(ptr0.x, ptr0.y); else lock?.free() }); const ptr0 = { x: innerWidth / 2, y: innerHeight / 2 }
const grabMouse = (e: PointerEvent) => { if (!e.isTrusted || e.pointerType !== 'mouse') return; ptr0.x = e.clientX; ptr0.y = e.clientY; if (tight.value) lock?.ask(e.clientX, e.clientY) }
function nearFoe(R: number) { const u = unit()!, S = sim.value!; let t: Sim['units'][0] | null = null, bd = R; for (const e of S.units) if (e.team !== mine().side && e.dead < 0 && (e.team !== 2 || e.prey) && S.shows(u, mine().side, e) && (!e.fort || S.lanes!.open(e))) { const d = Math.hypot(e.x - u.x, e.z - u.z) - (e.kit ? 1.5 : 0) + (e.fort ? 1 : 0); if (d < bd) { bd = d; t = e } } return t }
function attack(t: Sim['units'][0]) { const u = unit()!; act({ t: 'want', id: t.id }); walker.chase(t.id, (isRanged(u.def) ? 3.9 : .95) + (t.fort ? .75 : 0)) }
function strikeAt(x: number, y: number) { armedA.value = false; const t = under(x, y); if (t.foe) { raid = null; attack(t.foe); scene!.mark(t.foe, true); return } if (!t.p) return; raid = { x: t.p.x, z: t.p.z }; raidT = 0; walker.stop(); act({ t: 'want', id: -1 }); scene!.mark({ x: t.p.x, y: sim.value!.groundAt(t.p.x, t.p.z), z: t.p.z }, true) }
function raiding(dt: number) {
  const S = sim.value!, u = unit(); if (!raid || !u) return; if (u.dead >= 0) { raid = null; return } if ((raidT -= dt) > 0) return; raidT = .2
  const cur = walker.follow >= 0 ? S.units.find(e => e.id === walker.follow && e.dead < 0) : null; if (cur) return
  const t = nearFoe(6.5); if (t) return attack(t); if (Math.hypot(raid.x - u.x, raid.z - u.z) < .8) { raid = null; walker.stop(); return } if (!walker.path.length) { walker.go(S.map, u, raid, S.blocked); if (!walker.path.length) raid = null }
}
const halted = () => { raid = null; armedA.value = false; walker.stop(); act({ t: 'want', id: -1 }) }
function hitNow() { const u = unit(), S = sim.value!; if (!u || u.dead >= 0) return; if (mouse.value) { aiming.value = -1; armedA.value = !armedA.value; return } act({ t: 'hit' }); if (!tapM.value) return; const r = isRanged(u.def) ? 4.6 : 1.3; let t: Sim['units'][0] | null = null, bd = 6; for (const e of S.units) if (e.team !== mine().side && e.dead < 0 && S.shows(u, mine().side, e) && (!e.fort || S.lanes!.open(e))) { const d = Math.hypot(e.x - u.x, e.z - u.z) - (e.kit ? 2 : 0) + (e.fort ? 1 : 0); if (d < bd) { bd = d; t = e } } if (t && bd > r) { act({ t: 'want', id: t.id }); walker.chase(t.id, r * .85) } }
/** Ko‘chish kursori yoqilganda T yana bosilsa yoki tugmadan: o‘z qo‘rg‘oniga. */
const homeBase = () => { whither.value = false; raid = null; walker.stop(); act({ t: 'home' }) }
/** Bosilgan joyga eng yaqin o‘z minorasi, binosi yoki askari yoniga ko‘chadi. */
function homeTo(x: number, z: number) { const S = sim.value!; whither.value = false; raid = null; walker.stop(); if (!act({ t: 'home', c: S.cellAt(Math.max(.5, Math.min(S.map.w - .5, x)), Math.max(.5, Math.min(S.map.h - .5, z))) })) s.say('Ko‘chib bo‘lmadi') }
const eye = () => { freeCam.value = false }
function goHome() {
  if (lanes.value && hud.recall <= 0) { if (hud.homeCd) return s.say(`${hud.homeCd} soniyadan keyin tayyor bo‘ladi`); if (!whither.value && !sim.value!.canTp(mine())) return s.say('Ko‘chish o‘rami yo‘q, do‘kondan oling'); if (whither.value) return homeBase(); whither.value = true; return } walker.stop(); if (!act({ t: 'home' })) s.say(`${hud.homeCd} soniyadan keyin tayyor bo‘ladi`) }
/** Uch yo‘l: sarflanadigan va bosiladigan buyumlar. Kompyuterda sichqoncha turgan joyga. */
function use(id: UseId) { if (act({ t: 'sip', id })) return; const n = mine().stock[id]; s.say(!n ? 'Qolmagan, do‘kondan oling' : id === 'ward' ? 'Yaqinda fonus bor' : id === 'mana' ? 'Mana to‘la yoki shisha hali ishlayapti' : 'Jon to‘la yoki shisha hali ishlayapti') }
function useBag(i: number, key = false) { const d = sim.value!.lib.get(mine().items[i] ?? ''), at = key && pc.value && ptr.on ? spotAt(ptr.x, ptr.y) ?? undefined : undefined; if (!d?.act || d.act === 'kochish') return; if (!act({ t: 'use', i, x: at?.x, z: at?.z })) s.say((mine().useCd[d.id] ?? 0) > 0 ? `${d.name} hali tayyor emas` : 'Yaqinda nishon yo‘q') }
function sip() { if (lanes.value) return use('heal'); if (!act({ t: 'sip' })) s.say(!hud.potions ? 'Shisha qolmagan, do‘kondan oling' : 'Joningiz to‘la') }
function skill() { if (hud.spin <= 0 && !hud.caught && !act({ t: 'spin' })) s.say(hud.skill === 'blink' ? 'U tomonda sakraydigan bo‘sh joy yo‘q' : 'Yaqinda dushman yo‘q') }
/** Kichik xaritadan: qahramon yuradi, qahramonsiz o‘yinda kamera boradi. */
function fly(x: number, z: number, left = false) { const S = sim.value!, u = unit(); if (whither.value) { if (left || !mouse.value) homeTo(x, z); else whither.value = false; return } if (u && mouse.value && armedA.value && left) { armedA.value = false; raid = { x, z }; raidT = 0; return } if (lanes.value && (left || !pc.value)) { freeCam.value = true; stage.target.x = x; stage.target.z = z; return } if (!u) { stage.target.x = x; stage.target.z = z; return } if (u.dead >= 0 || u.caught || !tapM.value) return; raid = null; walker.go(S.map, u, { x, z }, S.blocked); const e = walker.path.at(-1); if (e) scene!.mark({ ...e, y: S.groundAt(e.x, e.z) }, false) }
/** Boshqa o‘yinlar natijasi: daraja, buyumlar va eng ko‘p yenggan minoralar. */
const stats = computed(() => { const S = sim.value; if (!S || !hud.result) return []; const p = mine(), L: [string, string | number][] = []; if (p?.unit && !S.has.seek) { if (hud.need) L.push(['Daraja', hud.rank + 1]); L.push(['Zarba', Math.round(p.unit.dmg)], ['Jon', Math.round(p.unit.max)]); if (hasShop.value) L.push(['Oltin', hud.gold], ['Buyumlar', p.items.length]) } const by = new Map<string, [number, number]>(); for (const t of S.towers) { const q = by.get(t.def.name) ?? [0, 0]; by.set(t.def.name, [q[0] + 1, q[1] + t.kills]) } for (const [k, v] of [...by].sort((a, b) => b[1][1] - a[1][1]).slice(0, 6)) L.push([`${k} ×${v[0]}`, v[1]]); return L })
const canPick = computed(() => !!sim.value?.towerSet.length && !s.stress && (sim.value.players[me]?.side ?? 0) === 0)
function mark() {
  const S = sim.value!; if (sel.value) scene!.select(sel.value.cell, S.stats(sel.value).range); else if (cell.value >= 0) scene!.select(cell.value, armed.value?.tower?.range ?? 0, S.canBuild(cell.value)); else scene!.select(-1, 0)
  scene!.showFree = !!armed.value && canPick.value
}
const V = new THREE.Vector3()
/** Mahorat ishlatgan qahramon tepasidagi yozuv: kim va nima ishlatgani darrov ko‘rinadi. Joyi har kadrda elementning o‘ziga yoziladi. */
interface Call { key: number; id: number; k: KitSkill; name: string; foe: boolean; until: number }
const calls = shallowRef<Call[]>([]), callEl = new Map<number, HTMLElement>(); let callN = 0
function shouts() {
  const S = sim.value!, now = performance.now(); for (const f of S.fx) if (f.type === 'cast' && f.by !== me) { const u = S.units.find(e => e.id === f.id), k = u && kitOf(u.def).skills[f.i!]; if (!u || !k?.spell || !S.shows(unit(), mine().side, u) || Math.hypot(u.x - stage.target.x, u.z - stage.target.z) > stage.size * 1.1) continue; calls.value = [...calls.value.filter(c => c.id !== u.id).slice(-5), { key: ++callN, id: u.id, k, name: k.name, foe: u.team !== mine().side, until: now + 1500 + (f.t ?? 0) * 1000 }] }
  if (!calls.value.length) return; if (calls.value.some(c => c.until < now)) calls.value = calls.value.filter(c => c.until >= now)
  for (const c of calls.value) { const e = callEl.get(c.key), u = S.units.find(q => q.id === c.id); if (!e || !u) continue; V.set(u.x, u.y + 1.75, u.z).project(stage.camera); e.style.transform = `translate(${(V.x + 1) * stage.w / 2}px, ${(1 - V.y) * stage.h / 2}px) translate(-50%, -100%)` }
}
/** Ekrandan tashqaridagi eng yaqin dushman va xazina qaysi tomonda: chetda strelka turadi. */
const edges = ref<{ id: string; x: number; y: number; a: number; foe: boolean }[]>([])
function look3() {
  const S = sim.value!, u = unit(), out: typeof edges.value = []; hud.near = 0; if (u && S.has.seek && S.hideT <= 0 && S.isHider(u) && !u.caught) for (const e of S.units) if (S.isSeeker(e)) hud.near = Math.max(hud.near, Math.min(1, (5.5 - Math.hypot(e.x - u.x, e.z - u.z)) / 4))
  if (u && S.has.seek) { const t = u.caught ? null : S.scent(u); if (t) { const a = Math.atan2(t.x - u.x, t.z - u.z), x = u.x + Math.sin(a) * 2, z = u.z + Math.cos(a) * 2; V.set(u.x, u.y, u.z).project(stage.camera); const X = V.x, Y = V.y; V.set(x, u.y, z).project(stage.camera); const dx = (V.x - X) * stage.w / 2, dy = (Y - V.y) * stage.h / 2, l = Math.hypot(dx, dy) || 1; out.push({ id: 'iz', x: (X + 1) * stage.w / 2 + dx / l * 74, y: (1 - Y) * stage.h / 2 - 20 + dy / l * 74, a: Math.atan2(dy, dx), foe: false }) } edges.value = out; return }
  if (!u || u.dead >= 0 || s.stress) { if (edges.value.length) edges.value = []; return }
  const W = stage.w, H = stage.h, L = 34, T = H < 460 ? 90 : 130, B = H - (H < 460 ? 40 : 130)
  const add = (id: string, x: number, y: number, z: number, foe: boolean) => { V.set(x, y + .6, z).project(stage.camera); const sx = (V.x + 1) * W / 2, sy = (1 - V.y) * H / 2; if (sx > -10 && sx < W + 10 && sy > -10 && sy < H + 10) return false; const cx = W / 2, cy = (T + B) / 2, dx = sx - cx, dy = sy - cy, k = Math.min((W / 2 - L) / Math.max(1, Math.abs(dx)), (B - T) / 2 / Math.max(1, Math.abs(dy))); out.push({ id, x: cx + dx * k, y: cy + dy * k, a: Math.atan2(dy, dx), foe }); return true }
  const near = <T extends { x: number; z: number }>(l: T[]) => l.map(e => ({ e, d: Math.hypot(e.x - u.x, e.z - u.z) })).sort((a, b) => a.d - b.d)
  let n = 0; for (const { e } of near(S.units.filter(e => e.team !== mine().side && e.dead < 0 && (!S.lanes || (e.ai === 'champ' && Math.hypot(e.x - u.x, e.z - u.z) < 11)) && S.shows(u, mine().side, e))).slice(0, 12)) if (n < 3 && add('u' + e.id, e.x, e.y, e.z, true)) n++
  const g = near(S.gems.filter(x => !x.taken))[0]; if (g) add('g', g.e.x, S.groundAt(g.e.x, g.e.z), g.e.z, false)
  edges.value = out
}
/** Ko‘rsatkich ostida nima bor: dushman, buyum yoki yer. */
type U1 = Sim['units'][0]
function under(x: number, y: number, any = false): { foe: U1 | null; item: number; p: ReturnType<typeof pickPoint> } {
  const S = sim.value!, u = unit()!, side = S.has.seek ? u.team : mine().side, kx = stage.w / 2, ky = stage.h / 2, px = stage.h / stage.size; let foe: Sim['units'][0] | null = null, bd = touch ? Math.max(30, .6 * px) : .42 * px
  for (const e of S.units) if ((any || e.team !== side || (S.lanes && e.ai === 'lane' && e.hp < e.max * .5)) && e.dead < 0 && !e.caught && S.shows(unit(), side, e)) { V.set(e.x, e.y + .4, e.z).project(stage.camera); const d = Math.hypot(V.x * kx + kx - x, (ky - V.y * ky - y) * .75) - (e.fort ? .4 * px : 0); if (d < bd) { bd = d; foe = e } }
  const r = stage.ray(x, y), m = S.map, p = pickPoint(m, r.origin, r.direction); let item = -1, near = 1e9
  if (!foe) m.items.forEach((id, c) => { if (!id) return; const q = S.center(c), d = Math.hypot(q.x - (p?.x ?? q.x), q.z - (p?.z ?? q.z)); if (d > 1.6) return; V.set(q.x, q.y, q.z).project(stage.camera); const sx = V.x * kx + kx, sy = ky - V.y * ky, h = .8 * px * Math.cos(stage.pitch); if (Math.abs(sx - x) < .32 * px && y < sy + .25 * px && y > sy - h) { const k = Math.hypot(q.x - u.x, q.z - u.z) * .001 - sy; if (k < near) { near = k; item = c } } })
  return { foe, item, p }
}
/** Bosilgan joyga yuradi: dushman bo‘lsa ortidan boradi, daraxt yoki tosh bo‘lsa yoniga. */
function go(x: number, y: number, drag = false) {
  const S = sim.value!, u = unit(); if (!u || u.dead >= 0 || u.caught || S.result) return
  const t = under(x, y); if (!tapM.value && (drag || !t.foe)) return
  raid = null; if (mouse.value && t.foe?.team === mine().side) t.foe = null
  if (S.lanes && !drag) act({ t: 'want', id: t.foe?.id ?? -1 })
  if (t.foe && !drag) { walker.chase(t.foe.id, S.isSeeker(u) ? .3 : (isRanged(u.def) ? 3.9 : .95) + (t.foe.fort ? .75 : 0)); scene!.mark(t.foe, true); return }
  const q = t.item >= 0 && !drag ? S.center(t.item) : t.p; if (!q) return
  walker.go(S.map, u, q, S.blocked); const e = walker.path.at(-1); if (drag) return; if (e) scene!.mark({ ...e, y: S.groundAt(e.x, e.z) }, false)
  // Bosilgan joyga yetib bo‘lmasa, qizil belgi buni darrov aytadi
  if (t.item < 0 && (!e || Math.hypot(e.x - q.x, e.z - q.z) > .75)) scene!.mark({ x: q.x, y: S.groundAt(q.x, q.z), z: q.z }, true, !!e)
}
/** Jonzotni faqat tanlaydi: hech kim yurmaydi. */
function peek(x: number, y: number) { const t = under(x, y, true).foe; eyed.value = t ? t.id : -1 }
let skipHold = false
function hold(x: number, y: number, first: boolean, left = false) {
  const S = sim.value!, c = canPick.value ? scene!.map.pick(S.map, stage.ray(x, y)) : -1
  if (mouse.value) {
    // DotA dagidek: chap tugma tanlaydi yoki nishonni tasdiqlaydi, o‘ng tugma yuradi, uradi yoki nishonni bekor qiladi
    if (left) { if (!first) return; if (whither.value) { const q = spotAt(x, y); if (q) homeTo(q.x, q.z) } else if (armedA.value) strikeAt(x, y); else if (aiming.value >= 0) castNow(aiming.value, spotAt(x, y) ?? undefined); else peek(x, y); return }
    if (first && (armedA.value || aiming.value >= 0 || whither.value)) { whither.value = false; armedA.value = false; aiming.value = -1; scene!.aim = null; skipHold = true; return }
    if (first) skipHold = false; else if (skipHold) return
    if (first) { holdAt = null; go(x, y); holdT = .15 } else holdAt = { x, y }
    return
  }
  if (aiming.value >= 0) { if (first) castNow(aiming.value, spotAt(x, y) ?? undefined); return }
  if (first && left && lanes.value) { peek(x, y); const e = S.units.find(q => q.id === eyed.value); if (e && e.team === mine().side) return }
  if (first) { holdAt = null; if (armed.value || (c >= 0 && S.towerAt(c))) return; go(x, y); holdT = 0 }
  else if (!armed.value) holdAt = { x, y }
}
function hover(x: number, y: number) {
  ptr = { x, y, on: true }; if (aiming.value >= 0) { const sp = spellAt(aiming.value), p = spotAt(x, y); if (sp && p) scene!.aim = { x: p.x, z: p.z, r: aimed(sp).r, R: aimed(sp).R } }
  if (armed.value) { cell.value = scene!.map.pick(sim.value!.map, stage.ray(x, y)); mark(); return }
  if (!unit()) return; const t = under(x, y); scene!.hover = t.foe?.id ?? -1; point(!!t.foe && (t.foe.team !== mine().side || armedA.value), t.item >= 0)
}
function tap(x: number, y: number, isMouse = false) {
  const S = sim.value!; if (S.result || (mouse.value && isMouse)) return; if (whither.value) { const q = spotAt(x, y); if (q) homeTo(q.x, q.z); return } if (aiming.value >= 0) return castNow(aiming.value, spotAt(x, y) ?? undefined)
  if (unit() && !armed.value) { const c = canPick.value ? S.towerAt(scene!.map.pick(S.map, stage.ray(x, y))) : null; sel.value = null; cell.value = -1; if (!c) { mark(); sync(); if (!isMouse) go(x, y); return } }
  if (!canPick.value) return
  const c = scene!.map.pick(S.map, stage.ray(x, y)), t = S.towerAt(c); sel.value = null
  if (t) { sel.value = t; armed.value = null; cell.value = -1 }
  else if (c >= 0 && armed.value) { if (S.canBuild(c) && S.gold >= armed.value.tower!.price && act({ t: 'build', c, id: armed.value.id })) { cell.value = -1; if (S.gold < armed.value.tower!.price) armed.value = null } else { s.say(S.canBuild(c) ? 'Oltin yetmaydi' : 'Bu yerga qurib bo‘lmaydi'); cell.value = c } }
  else if (c >= 0 && S.canBuild(c)) cell.value = cell.value === c ? -1 : c
  else { cell.value = -1; if (c >= 0) s.say('Bu yerga qurib bo‘lmaydi') }
  mark(); sync()
}
/** Kartani xaritaga sudrab olib borib qo‘yib yuborsa, minora o‘sha yerga quriladi. */
const drag = shallowRef<{ d: AssetDef; x: number; y: number; on: boolean; up: number } | null>(null); let dragged = false
function grab(d: AssetDef, e: PointerEvent) { dragged = false; if (e.button) return; drag.value = { d, x: e.clientX, y: e.clientY, on: false, up: e.pointerType === 'touch' ? 46 : 0 }; addEventListener('pointermove', pull); addEventListener('pointerup', drop); addEventListener('pointercancel', drop) }
function pull(e: PointerEvent) {
  const g = drag.value!, S = sim.value!; if (!g.on) { if (g.y - e.clientY < 14) return; if (S.gold < g.d.tower!.price) { s.say('Oltin yetmaydi'); return drop() } armed.value = g.d; sel.value = null }
  drag.value = { ...g, on: true, x: e.clientX, y: e.clientY - g.up }; hover(e.clientX, e.clientY - g.up)
}
function drop(e?: PointerEvent) {
  const g = drag.value; drag.value = null; removeEventListener('pointermove', pull); removeEventListener('pointerup', drop); removeEventListener('pointercancel', drop); if (!g?.on) return
  dragged = true; setTimeout(() => (dragged = false), 60); const S = sim.value!, c = cell.value, home = document.elementFromPoint(e?.clientX ?? 0, e?.clientY ?? 0)?.closest('[data-cards]'); armed.value = null; cell.value = -1
  if (e?.type === 'pointerup' && !home) { if (c < 0 || !S.canBuild(c)) s.say('Bu yerga qurib bo‘lmaydi'); else act({ t: 'build', c, id: g.d.id }) }
  mark(); sync()
}
function card(d: AssetDef) {
  if (dragged) return
  const S = sim.value!; sel.value = null
  if (S.gold < d.tower!.price) return s.say('Oltin yetmaydi')
  if (cell.value >= 0 && S.canBuild(cell.value) && act({ t: 'build', c: cell.value, id: d.id })) { cell.value = -1; armed.value = null } else armed.value = armed.value === d ? null : d
  mark(); sync()
}
const make = (k: 'wall' | 'fire') => { if (!act({ t: 'make', k })) s.say((k === 'wall' ? hud.wallOk : hud.fireOk) ? 'Oldingizda bo‘sh joy yo‘q' : 'Resurs yetmaydi, daraxt va tosh yig‘ing') }
const forge = () => { if (!act({ t: 'weapon' })) s.say('Tosh yetmaydi') }, eat = () => { if (!act({ t: 'eat' })) s.say(hud.food ? 'Qorningiz to‘q' : 'Meva yo‘q, butalardan tering') }
function up() { act({ t: 'up', c: sel.value!.cell }); mark(); sync() }
function fix() { if (!act({ t: 'fix', c: sel.value!.cell })) s.say('Oltin yetmaydi'); mark(); sync() }
const aim = (id: AimId) => { act({ t: 'aim', c: sel.value!.cell, id }); sync() }, plan = computed(() => list.value && sim.value ? Array.from({ length: hud.waves }, (_, i) => ({ n: i + 1, l: sim.value!.wave(i + 1) })) : []), kinds = computed(() => [...new Map(plan.value.flatMap(w => w.l.map(f => [f.def.id, f.def] as const))).values()])
function sell() { act({ t: 'sell', c: sel.value!.cell }); sel.value = null; mark(); sync() }

function frame(dt: number) {
  const S = sim.value!, froze = !online && scene!.stop > 0; scene!.stop = Math.max(0, scene!.stop - dt); if (fitted !== stage.w * 1e4 + stage.h) { fitted = stage.w * 1e4 + stage.h; fit() }
  const kx = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')), ky = +(keys.has('KeyW') || keys.has('ArrowUp')) - +(keys.has('KeyS') || keys.has('ArrowDown'))
  const way = tapM.value, ix = way ? 0 : kx || stick.x, iy = way ? 0 : ky || stick.y, a = stage.yaw; let inp = { x: Math.cos(a) * ix - Math.sin(a) * iy, z: -Math.sin(a) * ix - Math.cos(a) * iy }
  const hero = unit(); if (hero) {
    if (ix || iy || walker.path.length) stick.used = true
    if (ix || iy || hero.dead >= 0 || hero.caught) { if (!way && walker.follow >= 0 && S.lanes) act({ t: 'want', id: -1 }); walker.stop(); holdAt = null }
    else { if (!way && walker.follow < 0) walker.stop(); if (way && holdAt && (holdT -= dt) <= 0) { holdT = .12; go(holdAt.x, holdAt.y, true) } if (!paused.value) { const w = walker.steer(S.map, hero, dt * speed.value, S.units, S.blocked); if (w) inp = w } }
    if (S.lanes) raiding(dt); scene!.trail = walker.path; mine().input = inp
  }
  if (guest) {
    S.glide(dt); if ((sendT += dt) > .06) { sendT = 0; const q = { x: +inp.x.toFixed(2), z: +inp.z.toFixed(2) }, k = q.x + ',' + q.z; if (k !== lastIn) { lastIn = k; net.up({ k: 'in', ...q }) } }
  } else if (!paused.value && !halt.value) { acc = Math.min(acc + dt * speed.value * (froze ? .08 : 1), .2 * speed.value); const h = 1 / 60; while (acc >= h) { S.step(Math.min(acc, 1 / 30)); acc -= Math.min(acc, 1 / 30) } }
  if (online && !guest) {
    dirty ||= S.mapDirty; sent.push(...S.fx); if ((sendT += dt) > .075) { sendT = 0; const full = dirty || snaps++ % 20 === 0; dirty = false; net.toAll({ k: 'snap', d: S.snapshot(full), fx: sent.slice(-40) }); sent = [] }
  }
  stage.slack = pc.value ? stage.size * .24 : 0
  if (pc.value && !paused.value && !halt.value) { const E = 12, A = (k: string) => +keys.has('Arrow' + k), on = edge.on, ex = (on ? edge.x < E ? -1 : edge.x > stage.w - E ? 1 : 0 : 0) || (tapM.value ? A('Right') - A('Left') : 0), ey = (on ? edge.y < E ? -1 : edge.y > stage.h - E ? 1 : 0 : 0) || (tapM.value ? A('Down') - A('Up') : 0); if (ex || ey) { freeCam.value = true; stage.pan(-ex * stage.h * .9 * dt, -ey * stage.h * .9 * dt, S.map.w, S.map.h) } }
  const u = unit(); if (u && !freeCam.value) { const k = 1 - Math.exp(-dt * 6); const v = look2(u); stage.target.x += (v.x - stage.target.x) * k; stage.target.z += (v.z - stage.target.z) * k; stage.target.y += (u.y + .4 - stage.target.y) * k }
  if (S.result && !ended) { ended = true; sync(); finish(); music('off'); play(hud.result === 'lose' ? 'lose' : 'win') } else if (!S.result) music(s.stress ? 'off' : S.lanes ? 'tale' : S.has.seek ? 'sneak' : S.day < .5 ? 'night' : S.enemies ? 'battle' : 'calm')
  for (const f of S.fx) if (f.type === 'die' && (S.has.gold || S.has.shop && f.by === me) && f.s !== 9) loot('coin', 'gold', f.x, f.y, f.z); else if (f.type === 'coin') loot('chest', 'gems', f.x, f.y, f.z)
    else if (f.type === 'pick' && f.color) loot(f.color === '#a9744a' ? 'wood' : f.color === '#b4bcc2' ? 'stone' : 'meat', f.color === '#a9744a' ? 'wood' : f.color === '#b4bcc2' ? 'stone' : 'food', f.x, f.y, f.z)
  if (S.lanes) shouts()
  stage.light(S.day); scene!.draw(paused.value || halt.value ? 0 : dt * speed.value * (froze ? .15 : 1)); stage.shake = Math.max(scene!.shake, stage.shake * Math.exp(-dt * 11)); scene!.shake = 0
  if ((tick += dt) > .12) { tick = 0; sync(); look3(); for (const q of [mini, mini2]) q.value?.paint({ x: stage.target.x, z: stage.target.z, s: stage.size }) }
  if (s.stress && !bench.done) { bench.t += dt; if (bench.t > .7) bench.frames++; if (bench.t >= 3.2) { bench.res.push({ n: STEPS[bench.i], fps: Math.round(bench.frames / (bench.t - .7)) }); bench.frames = bench.t = 0; if (++bench.i >= STEPS.length) bench.done = true; else S.setStress(STEPS[bench.i]) } }
}
const pick = (i: number) => { if (act({ t: 'pick', i })) { const p = hud.offer[i]; if (p) play('power') } }, power = (id: PowerId) => POWERS.find(p => p.id === id)!
const owned = computed(() => POWERS.filter(p => hud.powers[p.id])), portrait = computed(() => { const u = sim.value?.players[me]?.unit; return u ? characterThumb(u.def, 'head') : '' }), skills = computed(() => hud.hpMax > 0 && !hud.result && !hud.caught)
const portraitUnit = computed(() => sim.value?.players[me]?.unit?.def)
const chips = computed(() => { const S = sim.value; if (!S) return []; const L: { id: string; i: IconId; v: string | number; name: string; low?: boolean }[] = []
  if (S.has.gold || hasShop.value) L.push({ id: 'gold', i: 'coin', v: hud.gold, name: 'Oltin' }); if (hud.gemMax) L.push({ id: 'gems', i: 'chest', v: `${hud.gems}/${hud.gemMax}`, name: 'Xazina' })
  if (S.has.gather) L.push({ id: 'wood', i: 'wood', v: hud.wood, name: 'Yog‘och' }, { id: 'stone', i: 'stone', v: hud.stone, name: 'Tosh' }); if (S.has.hunger) L.push({ id: 'food', i: 'meat', v: hud.eat + '%', name: 'To‘qlik', low: hud.eat < 25 })
  if (S.has.seek) { if (S.pass) L.push({ id: 'fuse', i: 'curse', v: `${hud.fuse} s`, name: 'La’nat qafasga tushirishiga', low: hud.fuse < 7 }); if (hud.lamps) L.push({ id: 'lit', i: 'lamp', v: `${hud.lit}/${hud.lamps}`, name: 'Yongan mash’allar' }); L.push({ id: 'hid', i: S.pass ? 'hero' : 'eye', v: hud.hidden, name: S.pass ? 'Qolganlar' : 'Topilmaganlar' }) }; if (hud.baseMax && hud.hpMax) L.unshift({ id: 'base', i: 'castle', v: hud.base, name: 'Baza', low: hud.base < hud.baseMax * .35 })
  if (S.lanes) { L.length = 0; L.push({ id: 'own', i: 'castle', v: hud.mine + '%', name: 'O‘z qo‘rg‘oningiz', low: hud.mine < 40 }, { id: 'foe', i: 'flag', v: hud.theirs + '%', name: 'Raqib qo‘rg‘oni' }); }
  if (S.has.night) L.push({ id: 'day', i: hud.day > .5 ? 'sun' : 'moon', v: `${hud.days + 1}-kun`, name: 'Kun' }); else if (hud.waves) L.push({ id: 'wave', i: 'swords', v: `${hud.wave}/${hud.waves}`, name: 'To‘lqin' }); if (hud.limit >= 0) L.push({ id: 'time', i: 'clock', v: clock(hud.limit), name: 'Qolgan vaqt', low: hud.limit < 10 }); return L })
watch(() => hud.wave, (n, o) => { if (n > o && !sim.value?.has.gather) shout(`${n}-to‘lqin`, n === hud.waves ? 'Oxirgisi!' : '') })
watch(() => hud.seeker, (n, o) => { if (n !== o && sim.value?.pass && !hud.caught && hud.time > 1) shout(n ? 'La’nat sizda!' : 'Qutuldingiz', n ? 'Birortasiga tegib o‘tkazing' : '', n) })
watch(() => hud.lit, (n, o) => { if (n > o) shout(`Mash’al yondi: ${n}/${hud.lamps}`, '', hud.seeker) })
let forts = ''
watch(() => hud.prep, (n, o) => { if (n <= 10 && draft.value.length && online) chooser.value?.done(); if (!n && o) shout('Jang boshlandi', 'Qo‘shinlar yo‘lga chiqdi') })
watch(() => [hud.time, hud.result], () => { const S = sim.value; if (!S?.lanes || hud.result) return; const k = S.lanes.forts.map(f => +(f.dead >= 0)).join(''); if (forts.length === k.length && k !== forts && hud.time > 1) { const f = S.lanes.forts[[...k].findIndex((c, i) => c !== forts[i])]; if (f) shout(f.team === (mine()?.side ?? 0) ? (f.fort!.rax !== undefined ? 'Kazarmangiz' : 'Minorangiz') + ' quladi' : f.fort!.rax !== undefined ? 'Raqib kazarmasi quladi' : 'Raqib minorasi quladi', f.team === (mine()?.side ?? 0) ? '' : f.fort!.rax !== undefined ? 'Bu yo‘ldagi qo‘shiningiz kuchaydi' : 'Yo‘l ochildi, oldinga!', f.team === (mine()?.side ?? 0)) } forts = k; if (hud.time === 2 && hud.prep) shout('Tayyorlaning', 'Do‘kondan buyum oling, Mahoratlar tugmasida mahorat tanlang') })
watch(() => hud.tick, () => { const S = sim.value, u = unit(); if (!S?.lanes || !u?.kit) return; const h = u.kit; if (h.rank > was.rank && hud.time > 1) shout(`${h.rank}-daraja`, h.rank === 6 || h.rank === 11 || h.rank === 16 ? 'Kuchli mahorat ochildi' : ''); if (h.soul > 0 && !was.soul) shout('Boshliq yengildi', 'Yiqilsangiz bir marta shu joyda tirilasiz'); const M = S.lanes.mega; if (M[0] + M[1] > was.mega) shout(M[1 - mine().side] ? 'Raqib kazarmalari tugadi' : 'Kazarmalaringiz tugadi', 'Endi ulkan qo‘shin yuradi', !M[1 - mine().side]); was = { rank: h.rank, soul: h.soul > 0, mega: M[0] + M[1] } }); let was = { rank: 1, soul: false, mega: 0 }
watch(() => hud.gotN, (n, o) => { if (n > o) hud.got.startsWith('mail:') ? s.say(`${sim.value?.lib.get(hud.got.slice(5))?.name ?? 'Buyum'} yetib keldi`) : hud.got.startsWith('rune:') ? shout(RUNES[hud.got.slice(5) as RuneId].name, RUNES[hud.got.slice(5) as RuneId].text) : hud.got[0] === '+' ? shout(hud.got, 'Sumka to‘la, sandiq oltin berdi') : shout(sim.value?.lib.get(hud.got)?.name ?? '', 'Sandiqdan topildi') })
watch(() => hud.quest, (q, o) => { if (!q && o && o.got >= o.n) shout(`+${o.pay} oltin`, 'Topshiriq bajarildi') })
watch(() => hud.quest?.id, id => { if (id && hud.quest) shout(QUESTS[id].text(hud.quest.n), `Topshiriq: ${hud.quest.pay} oltin`) })
watch(() => hud.bossName, (n, o) => { if (n && !o) shout(n, 'Boshliq keldi', true) })
watch(() => hud.day > .5, d => { if (sim.value?.has.night) shout(d ? `${hud.days + 1}-kun` : 'Tun tushdi', d ? 'Yig‘ing va quring' : 'Ehtiyot bo‘ling', !d) })
const touch = matchMedia('(pointer: coarse)').matches
/** Pauzadagi tugmalar ro‘yxati: shu o‘yinda ishlaydiganlari. */
const KEYLIST = computed(() => { const S = sim.value; if (!S) return []; return ([...(lanes.value ? [...(tapM.value ? [['O‘ng tugma', 'Yurish, urish'], ['Chap tugma', 'Tanlash'], ['A', 'Hujum'], ['S', 'To‘xtash']] : [['W A S D', 'Yurish']]), [KEYS.value.join(' '), 'Mahoratlar'], ['1–6', 'Inventar'], ['H M V', 'Shisha, mana, fonus'], ['T', 'Ko‘chish'], ['C', 'Kamera'], ['B', 'Do‘kon'], ['Tab', 'Jadval']] : hud.hpMax ? [tapM.value ? ['Bosish', 'Yurish'] : ['W A S D', 'Yurish'], ['Q', 'Mahorat'], ...(S.has.seek ? [] : [['Shift', 'Sakrash']]), ...(hasShop.value ? [['B', 'Do‘kon'], ['H', 'Shisha'], ['G', 'Tavsiya']] : []), ...(S.has.craft ? [['1 2 3', 'Yasash']] : [])] : []), ...(canPick.value ? [['1–9', 'Minora tanlash'], ['U', 'Kuchaytirish'], ['X', 'Sotish'], ['N', 'Keyingi to‘lqin']] : []), ['Space', 'Pauza']]) as [string, string][] })
const typing = (e: KeyboardEvent) => (e.target as HTMLElement).tagName === 'INPUT'
const kd = (e: KeyboardEvent) => { if (draft.value.length || typing(e) || e.repeat && !e.code.startsWith('Arrow')) return; if (hud.offer.length && /^Digit[123]$/.test(e.code)) { pick(+e.code[5] - 1); return } if (e.code === 'KeyB' && hasShop.value) { openShop(); return } if (shop.value && lanes.value && store.value) { if (e.code === 'Escape') shop.value = false; else if (store.value.key(e)) e.preventDefault(); return } if (list.value) { if (e.code === 'Escape') list.value = false; return } if (big.value && e.code === 'Escape') { big.value = false; return } if (shop.value && (e.code === 'Escape' || !pc.value)) { if (e.code === 'Escape') shop.value = false; return } if (lanes.value && !hud.result && laneKey(e)) return; if (hasShop.value && e.code === 'KeyG') { buy(hud.tip.buy); return } if (hasShop.value && e.code === 'KeyH') { sip(); return } if (sim.value?.lanes && e.code === 'KeyT') { goHome(); return } if (e.code === 'Space') { e.preventDefault(); if (!hud.result && !online) paused.value = !paused.value } else if (e.code === 'Escape') { if (armed.value || sel.value || cell.value >= 0) { armed.value = null; sel.value = null; cell.value = -1; mark() } else if (!online) paused.value = true } else if (e.code === 'KeyN' && hud.next > 0 && !hud.foes) act({ t: 'next' }); else if (sel.value && e.code === 'KeyU') { if (hud.cost >= 0 && hud.gold >= hud.cost) up(); else s.say(hud.cost < 0 ? 'Eng yuqori daraja' : 'Oltin yetmaydi') } else if (sel.value && e.code === 'KeyR' && hud.fix) fix(); else if (sel.value && (e.code === 'KeyX' || e.code === 'Delete')) sell(); else if (canPick.value && !sim.value!.has.craft && /^Digit[1-9]$/.test(e.code)) { const d = sim.value!.towerSet[+e.code[5] - 1]; if (d) card(d) } else if (e.code === 'Digit1' && sim.value!.has.craft) make('wall'); else if (e.code === 'Digit2' && sim.value!.has.craft) make('fire'); else if (e.code === 'Digit3' && hud.armCost > 0) forge(); else if (e.code === 'ShiftLeft' || e.code === 'KeyF') act({ t: 'dash' }); else if (e.code === 'KeyQ') skill(); else if (e.code === 'KeyR' && hud.hpMax && (canPick.value || sim.value!.has.craft)) { open.value = !open.value; armed.value = null; sel.value = null; mark() } else if (e.code === 'KeyE' && sim.value!.has.hunger) eat(); else { if (e.code.startsWith('Arrow')) e.preventDefault(); keys.add(e.code) } }
/** Uch yo‘lda tugmalar: mahoratlar, zarba, to‘xtash, kamera. Shift bilan bosilsa mahorat o‘rganiladi. */
function laneKey(e: KeyboardEvent) { const i = KEYS.value.indexOf(e.code.replace('Key', '')); if (i >= 0) { const h = unit()?.kit; if (e.shiftKey || (h && !h.lv[i])) learn(i); else castKey(i); return true } if (tapM.value && e.code === 'KeyA') { hitNow(); return true } if (tapM.value && e.code === 'KeyS') { halted(); return true } if (e.code === 'KeyC') { eye(); return true } if (e.code === 'KeyT') { goHome(); return true } if (/^Digit[1-6]$/.test(e.code)) { useBag(+e.code[5] - 1, true); return true } if (e.code === 'KeyM' || e.code === 'KeyV') { use(e.code === 'KeyM' ? 'mana' : 'ward'); return true } if (e.code === 'Tab') { e.preventDefault(); panel.value?.table(); return true } if (e.code === 'Escape' && (armedA.value || aiming.value >= 0 || whither.value)) { armedA.value = false; aiming.value = -1; whither.value = false; scene!.aim = null; return true } return e.code === 'ShiftLeft' || e.code === 'KeyN' }
const ku = (e: KeyboardEvent) => keys.delete(e.code), hide = () => { keys.clear(); if (document.hidden && !hud.result && !online) paused.value = true }
const leave = () => { if (!online) s.view = s.playFrom; else if (guest) { net.leave(); s.view = 'games' } else net.finish() }
/** Natija oynasidan yoki pauzadan: rejim va qiyinlikni qaytadan tanlash. */
const change = () => { s.view = s.playFrom === 'rules' ? 'games' : s.playFrom; s.setup = true }, what = computed(() => { const m = modesOf(s.game).find(x => x.id === s.choice.mode); return [m?.name, DIFFS[s.choice.diff].name].filter(Boolean).join(', ') })
const again = () => { if (online) net.finish(); else { start(); if (lanes.value) offer() } }
onMounted(() => {
  s.data.settings.tips = (s.data.settings.tips ?? 0) + 1; start(); offer(); stage.onFrame = frame
  if (guest) net.on.snap = (d, fx) => { sim.value!.apply(d); sim.value!.fx.push(...fx) }
  else if (online) { net.on.input = (i, x, z) => { const p = sim.value!.players[i]; if (p) p.input = { x, z } }; net.on.cmd = (i, c) => sim.value!.command(i, c); net.on.left = i => { const p = sim.value!.players[i]; if (p) { p.input = { x: 0, z: 0 }; p.gone = true } } }
  const hero = !!unit()
  cam = mapCamera({ range: () => hero && lanes.value ? [z0 * .6, z0 * 1.35] : hero ? [4, Math.max(z0 * 1.9, 18)] : [4, 62], size: () => [sim.value!.map.w, sim.value!.map.h], onTap: (x, y, mouse) => { holdAt = null; tap(x, y, mouse) }, onHover: hover, onHold: hero ? hold : undefined, onPick: hero ? peek : undefined, look: x => lanes.value && (tapM.value || x > stage.w * .5), onLook: () => { if (lanes.value) freeCam.value = true }, onRelease: () => { holdAt = null }, keys: !hero, onStick: hero ? (dx, dy, at) => { if (tapM.value) { stick.x = stick.y = 0; return } stick.ax = at.x; stick.ay = at.y; const l = Math.hypot(dx, dy), k = l > 8 ? Math.min(1, l / 46) / l : 0; if (k && !stick.x && !stick.y) freeCam.value = false; stick.x = dx * k; stick.y = -dy * k } : undefined })
  lock = mouse.value ? new MouseLock(curEl.value!, tipEl.value!, () => { edge.on = false; if (tight.value && !online) paused.value = true }, () => point()) : undefined; addEventListener('pointerdown', grabMouse, true); addEventListener('pointermove', edgeMove); document.documentElement.addEventListener('pointerleave', edgeOut); point(); addEventListener('keydown', kd); addEventListener('keyup', ku); document.addEventListener('visibilitychange', hide)
})
onBeforeUnmount(() => { lock?.dispose(); removeEventListener('pointerdown', grabMouse, true); drop(); clearTimeout(bt); stage.canvas.style.cursor = ''; net.on.snap = net.on.input = net.on.cmd = net.on.left = undefined; stage.onFrame = null; stage.still = false; cam.dispose(); scene?.dispose(); stage.light(1); stage.adaptive = true; stage.slack = 0; removeEventListener('pointermove', edgeMove); document.documentElement.removeEventListener('pointerleave', edgeOut); removeEventListener('keydown', kd); removeEventListener('keyup', ku); document.removeEventListener('visibilitychange', hide) })
const lowQ = matchMedia('(max-height: 459px)'), low = ref(lowQ.matches), lowSet = () => { low.value = lowQ.matches }; lowQ.addEventListener('change', lowSet); onBeforeUnmount(() => lowQ.removeEventListener('change', lowSet))
const ok = computed(() => bench.res.filter(r => r.fps >= 45).at(-1)?.n ?? 0)
</script>
<template>
  <div class="fixed inset-0 z-30 overflow-hidden bg-table">
    <StageHost class="absolute inset-0" />
    <!-- Yuqori qator: chapda portret va hisoblagichlar, o‘ngda to‘xtatish va kichik xarita. Faqat hozir kerak bo‘lgani turadi -->
    <div class="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2 lg:p-4 lg:[zoom:1.15]">
      <div v-if="!s.stress && !lanes" class="min-w-0">
        <div v-if="hud.hpMax" class="flex w-fit items-center gap-2 rounded-2xl bg-glass p-1 pr-3">
          <div class="medal size-10 shrink-0" :class="!sim?.has.seek && hud.hp < hud.hpMax * .3 && 'bg-anor!'"><div class="ich"><img v-if="portrait" :src="portrait" alt="" class="size-full object-cover"></div></div>
          <b v-if="sim?.has.seek" class="text-[16px] leading-none" :class="sim.pass && hud.seeker && 'text-[#c9a0ff]'">{{ hud.caught ? 'Qafasda' : hud.seeker ? sim.pass ? 'La’nat sizda' : 'Quvlovchi' : sim.pass ? 'Qoching' : 'Yashirin' }}</b>
          <div v-else class="w-28"><p class="mb-1 flex items-baseline justify-between text-[14px] leading-none tabular-nums"><b>{{ hud.hp }}</b><span v-if="hud.need" class="text-sun" :aria-label="`${hud.rank + 1}-daraja`"><GIcon i="star" :size="11" class="inline-block! align-baseline" /> {{ hud.rank + 1 }}</span></p>
            <div class="jon h-2" role="meter" aria-label="Jon" :aria-valuenow="hud.hp" aria-valuemin="0" :aria-valuemax="hud.hpMax"><div class="ich"><i class="bg-[#e2705c] transition-[width] duration-500" :style="{ width: hud.hp / hud.hpMax * 100 + '%' }" /><i :class="hud.hp < hud.hpMax * .3 ? 'qon' : 'oq'" :style="{ width: hud.hp / hud.hpMax * 100 + '%' }" /></div></div>
            <div v-if="hud.need" class="jon mt-1 h-1" role="meter" aria-label="Keyingi daraja" :aria-valuenow="hud.xp" aria-valuemin="0" :aria-valuemax="hud.need"><div class="ich"><i class="kuch transition-[width] duration-200" :style="{ width: hud.xp / hud.need * 100 + '%' }" /></div></div>
          </div>
        </div>
        <div v-else-if="hud.baseMax" class="flex w-fit items-center gap-2 rounded-2xl bg-glass p-1 pr-3"><GIcon i="castle" disc :size="38" class="bg-transparent!" /><div class="w-28"><b :key="hud.base" class="turt mb-1 block text-[16px] leading-none tabular-nums">{{ hud.base }}<span class="text-[.8em] font-normal opacity-75"> / {{ hud.baseMax }}</span></b><div class="jon h-2" role="meter" aria-label="Baza" :aria-valuenow="hud.base" aria-valuemin="0" :aria-valuemax="hud.baseMax"><div class="ich"><i class="pulat transition-[width]" :style="{ width: hud.base / hud.baseMax * 100 + '%' }" /></div></div></div></div>
        <dl class="mt-1.5 flex max-w-62 flex-wrap gap-1"><div v-for="c in chips" :key="c.id" :title="c.name" :data-c="c.id" class="chip chip-s" :class="[c.low && 'qalt', c.id === 'wave' && 'pointer-events-auto cursor-pointer']" :role="c.id === 'wave' ? 'button' : undefined" @click="c.id === 'wave' && (list = true)"><dt class="contents"><GIcon :i="c.i" :size="16" :label="c.name" /></dt><dd :key="c.id === 'time' ? '' : String(c.v)" class="turt tabular-nums" :class="c.low && 'text-[#f08a74]'">{{ c.v }}</dd></div></dl>
        <div class="mt-1 flex max-w-62 flex-wrap gap-1">
          <button v-if="hud.quest && !hud.result" type="button" class="chip chip-s tus pointer-events-auto text-gold" :aria-label="QUESTS[hud.quest.id].text(hud.quest.n)" @click="shout(QUESTS[hud.quest.id].text(hud.quest.n), `Mukofot ${hud.quest.pay} oltin`)"><GIcon :i="hud.quest.id" :size="16" /><span class="tabular-nums">{{ hud.quest.got }}/{{ hud.quest.n }}</span><span class="font-normal tabular-nums" :class="hud.quest.t < 10 ? 'text-[#f08a74]' : 'opacity-75'">{{ Math.ceil(hud.quest.t) }} s</span></button>
          <button v-if="hud.hpMax && hud.next > 0 && !hud.foes" type="button" class="chip chip-s pointer-events-auto bg-sun! text-ink!" :aria-label="`Keyingi to‘lqin ${hud.next} soniyada, hozir chaqirish`" @click="act({ t: 'next' })"><FastForward :size="16" aria-hidden="true" /><span class="tabular-nums">{{ hud.next }} s</span><span v-if="hud.early" class="flex items-center gap-0.5">+{{ hud.early }}<GIcon i="coin" :size="14" label="oltin" class="text-ink!" /></span></button>
        </div>
      </div><span v-else />
      <div class="flex shrink-0 flex-col items-end gap-1.5">
        <div class="pointer-events-auto flex items-center gap-1.5"><b v-if="sim?.has.team" class="chip text-[20px]! tabular-nums" aria-label="Hisob"><span class="text-[#8fc0dd]">{{ hud.a }}</span>:<span class="text-[#f08a74]">{{ hud.b }}</span></b><UiButton v-if="!s.stress && !online && !hud.hpMax" small label="Tezlik" @click="faster"><span class="tabular-nums">{{ speed }}×</span></UiButton><FullButton v-if="!OYNA && !ILOVA" small /><UiButton v-if="!s.stress && !online" small :icon="paused ? Play : Pause" :label="paused ? 'Davom etish' : 'To‘xtatib turish'" @click="paused = !paused" /><UiButton v-else small :icon="X" label="O‘yindan chiqish" @click="leave" /></div>
        <MiniMap v-if="sim && !s.stress && !pc && s.data.settings.mini !== false" ref="mini" :key="sim.game.id + starts + low" :sim="sim" :me="me" :w="wideMap ? 160 : lanes && !low ? 104 : 86" :view="lanes" @go="(x, z) => lanes || wideMap || !hud.hpMax ? fly(x, z) : (big = true)" />
      </div>
    </div>
    <LanesHud ref="panel" v-if="sim && lanes && !hud.result" :sim="sim" :me="me" :n="hud.tick" :hud="hud" :pc="pc" :keys="KEYS" :aiming="aiming" :armed="armedA" :free="freeCam" :mart="mart" @mart="v => (mart = v)" @cast="castBtn" @aim="aimAt" @loose="loose" @learn="learn" @hit="hitNow" @stop="halted" @shop="openShop" @sip="use" @use="i => useBag(i)" @home="goHome" @glyph="act({ t: 'glyph' })" @rebuy="act({ t: 'rebuy' })" @auto="act({ t: 'auto', on: !mine().auto })" @buy="buy(hud.tip.buy)" @eye="eye"><template #map><MiniMap ref="mini" :key="sim.game.id + starts" :sim="sim" :me="me" :w="172" view @go="fly" /></template></LanesHud>
    <!-- Ko‘chish: xarita ochilmaydi, bosilgan joyga eng yaqin o‘z minorasi yoki askari tanlanadi -->
    <div v-if="whither && sim && !hud.result" class="pointer-events-none absolute inset-x-0 top-[17dvh] z-8 flex flex-col items-center gap-2 px-4"><b class="text-center text-[17px] outlined">Qayerga ko‘chasiz? Joyni bosing</b><div class="pointer-events-auto flex gap-2"><UiButton small @pointerdown.stop @click="homeBase()">Qo‘rg‘onga</UiButton><UiButton small :icon="X" label="Bekor qilish" @pointerdown.stop @click="whither = false" /></div></div>
    <!-- Telefonda kichik xarita bosilsa kattalashadi, unda borar joy aniq tanlanadi -->
    <div v-if="big && sim && !hud.result" class="absolute inset-0 z-8 grid place-items-center bg-edge/55" @pointerdown="big = false"><MiniMap ref="mini2" :sim="sim" :me="me" :w="bigW" @go="(x, z) => { fly(x, z); big = false }" /></div>
    <!-- Boshliq joni -->
    <div v-if="hud.bossMax && !hud.result" class="tus pointer-events-none absolute inset-x-0 top-34 mx-auto w-56 max-w-[60vw] text-center short:top-13 lg:w-120 lg:max-w-[34vw]" :class="lanes ? 'lg:top-17' : 'lg:top-4'"><b class="mb-1.5 flex items-center justify-center gap-1.5 text-[16px] lg:text-[19px] leading-none outlined"><GIcon i="boss" :size="22" />{{ hud.bossName }}</b><div><div class="jon h-2 lg:h-3" role="meter" aria-label="Boshliq joni" :aria-valuenow="hud.boss" aria-valuemin="0" :aria-valuemax="hud.bossMax"><div class="ich"><i class="qon absolute inset-y-0 left-0 transition-[width]" :style="{ width: hud.boss / hud.bossMax * 100 + '%' }" /></div></div></div></div>
    <p v-if="s.data.settings.fps || s.stress" class="pointer-events-none absolute top-34 right-2 rounded-xl bg-glass px-2 py-1 text-sm tabular-nums lg:right-4">{{ hud.fps }} FPS, {{ s.stress ? STEPS[Math.min(bench.i, 3)] : hud.foes }} personaj</p>
    <span v-for="f in flies" :key="f.id" :ref="el => el && !(el as HTMLElement).dataset.go && ((el as HTMLElement).dataset.go = '1', land(el as Element, f))" class="pointer-events-none absolute z-5" :style="{ left: f.x + 'px', top: f.y + 'px' }"><GIcon :i="f.i" :size="30" /></span>

    <div v-for="c in calls" v-show="!hud.result" :key="c.key" :ref="el => { if (el) callEl.set(c.key, el as HTMLElement); else callEl.delete(c.key) }" class="pointer-events-none absolute top-0 left-0 z-4" :style="{ transform: 'translate(-400px, 0)' }"><span class="tus flex items-center gap-1 rounded-lg px-2 py-1 text-[13px] leading-none font-semibold whitespace-nowrap lg:text-[15px]" :class="c.foe ? 'bg-[#a63a28]' : 'bg-[#2b5f86]/85'"><SkillIcon :k="c.k" :size="19" />{{ c.name }}</span></div>
    <!-- Jon kam qolganda ekran cheti qizaradi -->
    <div v-if="hud.hpMax && hud.hp > 0 && hud.hp < hud.hpMax * .3 && !hud.result" class="xavf pointer-events-none absolute inset-0" aria-hidden="true" />
    <!-- Yashirinayotganda quvlovchi yaqinlashsa ekran cheti yurak urgandek qizaradi -->
    <div v-if="hud.near > 0 && !hud.result && !hud.caught" class="pointer-events-none absolute inset-0" :style="{ opacity: hud.near }" aria-hidden="true"><div class="xavf absolute inset-0" :style="{ animationDuration: 1.1 - hud.near * .75 + 's' }" /></div>
    <!-- O‘rtadagi xabarlar -->
    <div v-if="banner.text && !hud.result && !hud.offer.length" :key="banner.id" class="zarb pointer-events-none absolute inset-x-0 top-[24dvh] px-6 text-center short:top-[16dvh]"  role="status"><b class="block text-[34px] leading-none outlined lg:text-[64px] short:text-[32px]" :class="banner.bad ? 'text-[#f08a74]!' : null">{{ banner.text }}</b><span v-if="banner.sub" class="mt-1.5 block text-[17px] outlined lg:text-[26px]">{{ banner.sub }}</span></div>
    <div v-if="hud.combo > 2 && !hud.result && !hud.offer.length" class="pointer-events-none absolute top-[42dvh] right-3 text-right lg:right-6"><b :key="hud.combo" class="turt block text-[26px] leading-none text-sun! outlined lg:text-[48px]">{{ hud.combo }}×</b><span class="text-[14px] outlined">ketma-ket</span></div>
    <div v-if="hud.recall > 0 && !hud.result" class="pointer-events-none absolute inset-x-0 top-[30dvh] mx-auto w-44 text-center"><b class="mb-1.5 block text-[17px] outlined">{{ lanes ? 'Ko‘chyapsiz' : 'Uyga qaytyapsiz' }}</b><div class="jon h-2"><div class="ich"><i class="kuch" :style="{ width: (1 - hud.recall / 3) * 100 + '%' }" /></div></div></div>
    <p v-if="hud.revive && !hud.result && !lanes" class="absolute inset-x-0 top-1/3 px-4 text-center text-[28px] outlined">{{ hud.revive }} soniyada tirilasiz</p>
    <ChevronRight v-for="e in edges" v-show="!hud.result && !hud.offer.length" :key="e.id" :size="34" :stroke-width="3.5" class="pointer-events-none absolute -mt-4 -ml-4 drop-shadow-[0_1px_3px_rgb(0_0_0/.8)] transition-[left,top,rotate] duration-150 ease-linear" :class="e.foe ? 'text-[#ee7a5f]' : 'text-gold'" :style="{ left: e.x + 'px', top: e.y + 'px', rotate: e.a + 'rad' }" aria-hidden="true" />
    <img v-if="drag?.on" :src="assetThumb(drag.d)" alt="" class="pointer-events-none fixed z-20 size-16 -translate-x-1/2 -translate-y-full object-contain opacity-80" :style="{ left: drag.x + 'px', top: drag.y + 'px' }">
    <div v-if="touch && s.control === 'stick' && hud.hpMax && !hud.result && !hud.offer.length && (stick.x || stick.y || !stick.used)" class="pointer-events-none absolute size-26 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/45 bg-black/15" :style="stick.x || stick.y ? { left: stick.ax + 'px', top: stick.ay + 'px' } : { left: '82px', bottom: stage.h < 460 ? '60px' : lanes ? '128px' : canPick || sim?.has.craft ? '130px' : hud.waves ? '84px' : '40px', translate: '-50% 0' }"><i class="absolute top-1/2 left-1/2 size-10 rounded-full bg-white/85" :style="{ transform: `translate(calc(-50% + ${stick.x * 32}px), calc(-50% + ${-stick.y * 32}px))` }" /></div>
    <div v-if="hud.hideT > 0 && !hud.result" class="pointer-events-none absolute inset-0 flex items-start justify-center px-4 pt-[22dvh] text-center short:pt-[12dvh]" :class="hud.seeker && !sim?.pass && 'bg-deep'"><p class="text-[20px] leading-tight outlined">{{ sim?.pass ? hud.seeker ? 'La’nat sizda. Hamma tarqalyapti' : 'La’nat egasidan uzoqlashing!' : hud.seeker ? 'Ular yashirinyapti. Strelka vaqti-vaqti bilan yo‘l ko‘rsatadi' : sim?.has.seek?.p.then === 'join' ? 'Qoching! Tutilgan ham quvlovchi bo‘ladi' : hud.lamps ? `Yashirining, keyin ${hud.lamps} ta mash’alni yoqing` : 'Yashirining! O‘t ichi yoki quti ortiga' }}<b :key="hud.hideT" class="turt block text-[64px] leading-none short:text-[60px]">{{ hud.hideT }}</b></p></div>
    <p v-if="hud.caught && !hud.result" class="pointer-events-none absolute inset-x-0 top-1/3 text-center text-[30px] text-[#f08a74]! outlined">{{ sim?.pass ? 'La’nat sizni qafasga soldi' : 'Sizni topishdi' }}<span v-if="sim?.save" class="block text-[18px]">Do‘stingiz kelsa qutulasiz</span></p>

    <!-- Pastki qator: qurish, yasash, mahorat -->
    <div v-if="!s.stress && !hud.result && !hud.offer.length" class="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2.5 p-2.5 pb-4 lg:p-5 short:gap-1.5 short:pb-2">
      <p v-if="hud.hpMax && !canPick && !lanes && !stick.used && hud.time < 12" class="max-w-md rounded-xl bg-glass px-3 py-1.5 text-center text-[15px] short:max-w-80 short:text-[13px]">{{ tapM ? 'Borar joyni bosing.' : touch ? 'Barmoqni istalgan joyga bosib suring.' : 'W A S D bilan yuring.' }} {{ sim?.has.seek ? hud.lamps && !hud.seeker ? 'Mash’al yonida tursangiz, yonadi.' : '' : sim?.has.gather ? 'Daraxt yoki tosh yonida to‘xtasangiz, o‘zi yig‘adi.' : 'Zarbani qahramonning o‘zi beradi.' }}</p>
      <!-- O‘ng bosh barmoq atrofida: eng ko‘p bosiladigani katta va burchakda, qolganlari yoy bo‘ylab -->
      <template v-if="lanes" /><button v-else-if="skills && sim?.has.seek" type="button" class="mahorat mahorat-bosh pointer-events-auto relative size-17 self-end" :aria-label="talent.name" :title="`${talent.name}: ${talent.text} (Q)`" @click="skill"><GIcon :i="hud.skill" :size="30" /><kbd v-if="!touch" class="kb">Q</kbd><i v-if="hud.spin > 0" class="absolute inset-0 grid place-items-center rounded-[inherit] text-[22px] font-semibold text-white not-italic tabular-nums" :style="cool(hud.spin)">{{ Math.ceil(hud.spin * talent.cd) }}</i></button>
      <div v-else-if="skills" class="relative h-37 w-49 shrink-0 self-end lg:[zoom:1.15]">
        <button type="button" class="mahorat mahorat-bosh yoy right-0 bottom-0 size-17" :aria-label="talent.name" :title="`${talent.name} (Q)`" @click="skill"><GIcon :i="hud.skill" :size="32" /><kbd v-if="!touch" class="kb">Q</kbd><i v-if="hud.spin > 0" class="absolute inset-0 grid place-items-center text-[22px] font-semibold text-white not-italic tabular-nums" :style="cool(hud.spin)">{{ Math.ceil(hud.spin * talent.cd) }}</i></button>
        <button type="button" class="mahorat yoy right-19 bottom-0 size-13" aria-label="Sakrab qochish" title="Sakrab qochish (Shift)" @click="act({ t: 'dash' })"><GIcon i="dash" :size="25" /><kbd v-if="!touch" class="kb">Shift</kbd><i v-if="hud.dash > 0" class="absolute inset-0" :style="cool(hud.dash)" /></button>
        <button v-if="hasShop" type="button" class="mahorat yoy right-1 bottom-19 size-12" aria-label="Do‘kon va sumka" title="Do‘kon va sumka (B)" @click="shop = true"><GIcon i="cart" :size="23" /><kbd v-if="!touch" class="kb">B</kbd></button>
        <button v-if="hasShop && hud.potions" type="button" class="mahorat yoy right-15 bottom-15 size-12" :aria-label="`Shifo shishasi, ${hud.potions} ta`" title="Shifo shishasi (H)" @click="sip"><img :src="itemPicture('shisha')" alt="" class="size-8 object-contain"><kbd v-if="!touch" class="kb">H</kbd><b class="absolute top-0.5 right-1.5 text-[12px] leading-none outlined tabular-nums">{{ hud.potions }}</b></button>
        <button v-if="hasShop && hud.tip.buy" :key="hud.tip.buy" type="button" class="yoy tus right-15 bottom-28 flex h-10 items-center gap-1 rounded-full bg-sun pr-2.5 pl-1 text-[14px] font-semibold text-ink tabular-nums" :aria-label="`Tavsiya: ${sim!.lib.get(hud.tip.buy)?.name}, ${hud.tipPay} oltin`" :title="`${sim!.lib.get(hud.tip.buy)?.name} (G)`" @click="buy(hud.tip.buy)"><img :src="itemPicture(sim!.lib.get(hud.tip.buy)?.icon ?? '')" alt="" class="size-8 rounded-full bg-edge/85 object-contain p-0.5">{{ hud.tipPay }}<kbd v-if="!touch" class="ml-0.5 font-sans text-[12px] opacity-60">G</kbd></button>
        <button v-if="canPick || sim?.has.craft" type="button" class="mahorat yoy right-34 bottom-0 size-12" :class="open && 'mahorat-bosh'" :aria-pressed="open" aria-label="Qurish" title="Qurish" @click="open = !open; armed = null; sel = null; mark()"><Hammer :size="23" aria-hidden="true" /><kbd v-if="!touch" class="kb">R</kbd></button>
      </div>
      <!-- Sumka: olti joy doim ko‘rinib turadi, bosilsa do‘kon ochiladi -->
      <button v-if="skills && hasShop && !lanes" type="button" class="pointer-events-auto order-last flex shrink-0 items-center gap-1 rounded-2xl bg-glass p-1 lg:[zoom:1.25]" aria-label="Sumka va do‘kon" title="Sumka va do‘kon (B)" @click="shop = true"><span v-for="i in 6" :key="i" class="grid size-9 place-items-center rounded-xl bg-edge/55 short:size-8" :title="sim!.lib.get(hud.bag[i - 1] ?? '')?.name"><img v-if="hud.bag[i - 1]" :key="hud.bag[i - 1]" :src="itemPicture(sim!.lib.get(hud.bag[i - 1])?.icon ?? '')" alt="" class="turt size-8 object-contain short:size-7"></span></button>
      <div v-if="!hud.hpMax && hud.next > 0 && !hud.foes && foes.length" class="pointer-events-auto flex cursor-pointer items-center gap-1 rounded-2xl bg-glass p-1 pr-2.5" role="button" tabindex="0" aria-label="Keyingi to‘lqinda keladiganlar. Bossangiz hamma to‘lqinlar ochiladi" @click="list = true" @keydown.enter="list = true"><span v-for="f in foes" :key="f.def.id + f.boss" class="relative size-10 short:size-8" :title="`${f.def.name}: ${f.n}${f.def.stats.armor > 25 ? ', zirhli' : ''}${f.def.stats.resist > 25 ? ', sehrdan himoyali' : ''}`"><img :src="characterThumb(f.def, 'head')" alt="" class="size-full rounded-xl object-cover" :class="f.boss && 'ring-2 ring-[#ee7a5f]'"><b class="absolute -right-0.5 -bottom-0.5 text-[13px] leading-none outlined">{{ f.boss ? '' : f.n }}</b><GIcon v-if="f.boss" i="boss" :size="15" class="absolute -top-1 -left-1 text-gold" /><GIcon v-else-if="f.def.stats.armor > 25" i="shield" :size="14" class="absolute -top-0.5 -left-0.5 text-white" label="zirhli" /><GIcon v-else-if="f.def.stats.resist > 25" i="gem" :size="14" class="absolute -top-0.5 -left-0.5" label="sehrdan himoyali" /></span><ChevronRight :size="18" class="opacity-70" aria-hidden="true" /></div>
      <UiButton v-if="!hud.hpMax && hud.next > 0 && !hud.foes" kind="play" class="pointer-events-auto" :icon="FastForward" @click="act({ t: 'next' })">Keyingi to‘lqin: {{ hud.next }}<span v-if="hud.early" class="flex items-center gap-1">+{{ hud.early }}<GIcon i="coin" :size="20" label="oltin" class="text-ink!" /></span><kbd v-if="!touch" class="font-sans text-[13px] opacity-60">N</kbd></UiButton>
      <div v-if="sel" class="panel tus pointer-events-auto max-w-full space-y-2 p-2.5"><div class="flex items-center gap-2.5"><img :src="assetThumb(sel.def)" alt="" class="slot size-13 object-contain short:size-10"><div><b class="display block text-[19px] leading-tight">{{ sel.def.name }}</b><p class="mt-0.5 flex items-center gap-1 text-[15px]"><GIcon v-for="i in hud.level" :key="i" i="star" :size="16" /><GIcon i="sword" :size="18" class="ml-1.5" label="Zarba" />{{ hud.dmg }}<GIcon i="shield" :size="18" class="ml-1.5" label="Joni" /><span class="tabular-nums" :class="hud.thp < hud.tmax * .5 && 'text-[#f08a74]'">{{ hud.thp > 0 ? `${hud.thp}/${hud.tmax}` : 'Buzilgan, otmayapti' }}</span><GIcon i="skull" :size="17" class="ml-1.5" label="Yengganlari" /><span class="tabular-nums">{{ hud.tk }}</span></p></div></div>
        <div class="flex items-center gap-1" role="group" aria-label="Avval kimni uradi"><span class="mr-0.5 text-[14px] text-soft">Nishon</span><button v-for="a in AIMS" :key="a.id" type="button" :aria-pressed="hud.aim === a.id" class="h-10 flex-1 px-2 text-[14px]" :class="hud.aim === a.id ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="aim(a.id)">{{ a.name }}</button></div>
        <div class="flex flex-wrap gap-2 [&>button]:grow"><UiButton v-if="hud.fix" :kind="hud.thp > 0 ? 'soft' : 'play'" small :icon="Hammer" title="Tuzatish (R)" :disabled="hud.gold < hud.fix" @click="fix">Tuzatish<GIcon i="coin" :size="20" />{{ hud.fix }}</UiButton><UiButton v-if="hud.cost >= 0" kind="play" small :icon="ArrowUp" title="Kuchaytirish (U)" :disabled="hud.gold < hud.cost" @click="up">Kuchaytirish<GIcon i="coin" :size="20" />{{ hud.cost }}</UiButton><span v-else-if="hud.thp > 0" class="self-center text-soft">Eng yuqori daraja</span><UiButton small title="Sotish (X)" @click="sell">Sotish<GIcon i="coin" :size="20" />{{ hud.refund }}</UiButton></div></div>
      <div v-if="open && (sim?.has.craft || sim?.has.hunger) && !sel" class="panel no-bar pointer-events-auto flex max-w-full gap-1.5 overflow-x-auto p-2 [&>button]:flex [&>button]:h-17 [&>button]:w-18 short:[&>button]:h-15 short:[&>button]:w-17 short:[&>button]:text-[12px] short:[&_.belgi]:max-h-6 [&>button]:shrink-0 [&>button]:flex-col [&>button]:items-center [&>button]:justify-center [&>button]:text-[13px] [&>button]:leading-tight">
        <template v-if="sim.has.craft"><button type="button" class="slot relative hover:bg-well-2" :class="!hud.wallOk && 'opacity-70'" @click="make('wall')"><GIcon i="wall" :size="32" />Devor<kbd v-if="!touch" class="kb">1</kbd><span class="flex items-center gap-0.5 tabular-nums"><GIcon i="wood" :size="16" label="yog‘och" />{{ sim.cost('wall').wood }}</span></button>
          <button type="button" class="slot relative hover:bg-well-2" :class="!hud.fireOk && 'opacity-70'" @click="make('fire')"><GIcon i="fire" :size="32" />Gulxan<kbd v-if="!touch" class="kb">2</kbd><span class="flex items-center gap-0.5 tabular-nums"><GIcon i="wood" :size="16" label="yog‘och" />{{ sim.cost('fire').wood }}<GIcon i="stone" :size="16" label="tosh" />{{ sim.cost('fire').stone }}</span></button>
          <button type="button" class="slot relative hover:bg-well-2" :disabled="hud.armCost < 0" :class="hud.stone < hud.armCost && 'opacity-70'" @click="forge"><GIcon i="sword" :size="32" />Qurol {{ hud.arm }}<kbd v-if="!touch" class="kb">3</kbd><span class="flex items-center gap-0.5 tabular-nums"><template v-if="hud.armCost > 0"><GIcon i="stone" :size="16" label="tosh" />{{ hud.armCost }}</template><template v-else>eng zo‘r</template></span></button></template>
        <button v-if="sim.has.hunger" type="button" class="slot relative hover:bg-well-2" :class="!hud.food && 'opacity-70'" @click="eat"><GIcon i="meat" :size="32" />Yeyish<kbd v-if="!touch" class="kb">E</kbd><span class="tabular-nums">{{ hud.food }} ta</span></button>
      </div>
      <template v-if="canPick && !sel && (open || !hud.hpMax)">
        <TowerInfo v-if="armed" :d="armed" class="short:hidden" /><p v-else-if="cell >= 0 || !sim!.towers.length" class="rounded-xl bg-glass px-3 py-1 text-center text-[15px] short:text-[13px]">{{ cell >= 0 ? 'Endi minorani tanlang' : 'Minorani tanlang yoki xaritaga sudrab qo‘ying' }}</p>
        <div data-cards class="panel no-bar pointer-events-auto flex max-w-full gap-1.5 overflow-x-auto p-2 short:p-1.5"><button v-for="(t, i) in sim!.towerSet" :key="t.id" type="button" :aria-pressed="armed === t" :aria-label="`${t.name}, ${t.tower!.price} oltin`" :title="t.name" class="relative w-21 shrink-0 touch-pan-x pb-1.5 text-center sm:w-26 short:w-20 short:pb-1" :class="[armed === t ? 'slot-on -translate-y-1' : 'slot hover:bg-well-2', hud.gold < t.tower!.price && 'opacity-45']" @pointerdown="grab(t, $event)" @click="card(t)"><kbd v-if="!touch && !sim!.has.craft" class="absolute top-1.5 left-2 font-sans text-[12px] opacity-60">{{ i + 1 }}</kbd><img :src="assetThumb(t)" alt="" class="mx-auto size-14 object-contain sm:size-18 short:size-10" draggable="false"><span class="mb-1 block truncate px-1 text-[12px] leading-none sm:text-[13px] short:hidden">{{ t.name }}</span><span class="display flex items-center justify-center gap-1 text-[18px] leading-none tabular-nums"><GIcon i="coin" :size="20" />{{ t.tower!.price }}</span></button></div>
      </template>
    </div>

    <UnitCard v-if="eyedOn && sim && !hud.result" :sim="sim" :id="eyed" :me="me" :n="hud.tick" class="absolute z-9" :class="pc ? 'top-3 left-3' : 'top-28 left-2 short:top-2 short:left-48'" @close="eyed = -1" />
    <LanesShop ref="store" v-if="shop && sim && lanes && portraitUnit && !hud.result" :tab="shopTab" :sim="sim" :me="me" :n="hud.tick" :pc="pc" :home="hud.home || hud.revive > 0" :goal="goal" @buy="id => { buy(id); sync() }" @drop="i => { act({ t: 'drop', i }); sync() }" @goal="g => { goal = g; sync() }" @close="shop = false" />
    <ShopPanel v-else-if="shop && sim && portraitUnit && !hud.result && !hud.offer.length" :lib="sim.lib" :bag="hud.bag" :gold="hud.gold" :potions="hud.potions" :hero="portraitUnit" :goal="goal" @buy="buy" @drop="i => act({ t: 'drop', i })" @potion="act({ t: 'potion' }) || s.say(hud.gold < POTION.price ? 'Oltin yetmaydi' : 'Shishalar yetarli')" @goal="g => { goal = g; sync() }" @close="shop = false" />
    <UiModal v-if="list && !hud.result" title="Hamma to‘lqinlar" @close="list = false">
      <ul v-if="kinds.length" class="mb-3 grid gap-1.5 sm:grid-cols-2"><li v-for="c in kinds" :key="c.id" class="slot flex items-center gap-2.5 px-2.5 py-1.5 text-[14px] leading-snug"><img :src="characterThumb(c, 'head')" alt="" class="size-10 shrink-0 rounded-xl object-cover"><span><b class="block text-[15px]">{{ c.name }}: {{ TRAITS[traitOf(c)].name.toLowerCase() }}</b>{{ TRAITS[traitOf(c)].text }}</span></li></ul>
      <ol class="space-y-1.5"><li v-for="w in plan" :key="w.n" class="flex items-center gap-2.5 px-2.5 py-1.5" :class="[w.n === hud.wave + 1 ? 'slot-on' : 'slot', w.n <= hud.wave && 'opacity-45']"><b class="display w-7 shrink-0 text-center text-[19px] tabular-nums">{{ w.n }}</b><span class="flex flex-wrap gap-2"><span v-for="f in w.l" :key="f.def.id + f.boss" class="flex items-center gap-1 text-[15px] tabular-nums" :title="f.def.name"><img :src="characterThumb(f.def, 'head')" :alt="f.def.name" class="size-9 rounded-xl object-cover" :class="f.boss && 'ring-2 ring-[#ee7a5f]'">{{ f.boss ? 'boshliq' : f.n }}<GIcon v-if="f.def.stats.armor > 25" i="shield" :size="14" label="zirhli" /><GIcon v-if="f.def.stats.resist > 25" i="gem" :size="14" label="sehrdan himoyali" /></span></span></li></ol>
    </UiModal>
    <!-- Kuch tanlash -->
    <div v-if="hud.offer.length && !hud.result" class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-edge/75 p-4 short:gap-2 short:p-2">
      <div class="tus text-center"><h2 class="text-[38px] leading-none outlined lg:text-[52px] short:text-[24px]">{{ `${hud.rank + 1}-daraja` }}</h2><p class="mt-1 text-[21px] outlined short:text-[16px]">Bitta kuch tanlang</p></div>
      <div class="flex w-full max-w-3xl flex-col gap-3 sm:flex-row"><button v-for="(o, i) in hud.offer" :key="o" type="button" class="panel tus flex flex-1 items-center gap-4 overflow-hidden p-3.5 text-left transition-colors hover:bg-pick! hover:text-ink active:translate-y-1 sm:min-h-72 sm:flex-col sm:items-start sm:justify-between sm:p-6 short:min-h-0 short:gap-2 short:p-4" :style="{ animationDelay: i * 70 + 'ms' }" @click="pick(i)">
        <GIcon :i="o" :size="48" class="m-1.5 text-[#a9cf5e] sm:m-0" /><span><b class="display block text-[23px] leading-tight sm:text-[26px]">{{ power(o).name }}</b><span class="block text-[16px] leading-snug">{{ power(o).text }}</span><span class="mt-3 flex gap-1" :aria-label="`${hud.powers[o] ?? 0} / ${power(o).max}`"><i v-for="n in power(o).max" :key="n" class="h-1.5 w-5 rounded-full" :class="n <= (hud.powers[o] ?? 0) ? 'bg-[#a9cf5e]' : n === (hud.powers[o] ?? 0) + 1 ? 'bg-gold' : 'bg-current opacity-15'" /></span></span></button></div>
    </div>

    <div v-if="paused && !hud.result" class="absolute inset-0 z-10 grid place-items-center bg-edge/75 p-3"><div class="panel tus bar max-h-full w-full max-w-md overflow-y-auto p-4 short:max-w-3xl sm:p-5"><div class="grid gap-4 short:grid-cols-[15rem_1fr]">
      <div><div class="mb-3 flex items-baseline gap-3"><h2 class="text-[24px] leading-none">Pauza</h2><p class="truncate text-[14px] text-soft">{{ what }}</p></div>
        <UiButton kind="play" class="w-full" :icon="Play" @click="paused = false">Davom etish</UiButton>
        <div class="mt-2 grid grid-cols-3 gap-1.5"><button type="button" class="pauza" @click="paused = false; again()"><RotateCcw :size="19" aria-hidden="true" />Qaytadan</button><button type="button" class="pauza" @click="change"><SlidersHorizontal :size="19" aria-hidden="true" />Rejim</button><button type="button" class="pauza" @click="leave"><X :size="19" aria-hidden="true" />Chiqish</button></div>
        <ul v-if="owned.length" class="mt-3 flex flex-wrap gap-2" aria-label="Olingan kuchlar"><li v-for="p in owned" :key="p.id" class="relative" :title="`${p.name}: ${hud.powers[p.id]}`"><GIcon :i="p.id" disc :size="32" class="text-sun" :label="p.name" /><b class="absolute -right-0.5 -bottom-1 text-[13px] outlined">{{ hud.powers[p.id] }}</b></li></ul></div>
      <div><QuickSettings /><UiSeg v-if="hud.hpMax" class="mt-2" label="Tezlik" :of="[{ id: '1', name: '1×' }, { id: '2', name: '2×' }, { id: '4', name: '4×' }]" :model-value="String(speed) as '1'" @update:model-value="speed = +$event" />
        <details v-if="!touch" class="mt-2 text-[14px]"><summary class="flex h-9 cursor-pointer items-center text-soft">Tugmalar</summary><dl class="grid grid-cols-2 gap-x-5 gap-y-1"><div v-for="k in KEYLIST" :key="k[0]" class="flex items-baseline justify-between gap-2"><dt class="text-soft">{{ k[1] }}</dt><dd><kbd class="kb static!">{{ k[0] }}</kbd></dd></div></dl></details></div>
    </div></div></div>
    <div v-if="hud.result" class="bar absolute inset-0 z-10 grid place-items-center overflow-y-auto bg-edge/75 p-4 short:p-2"><div class="w-full short:[zoom:.86]" :class="lanes ? 'max-w-3xl' : 'max-w-sm short:max-w-md'" role="alert">
      <div v-if="!lanes" class="relative z-1 -mb-9 flex items-end justify-center"><GIcon v-for="i in 3" :key="i" i="star" :size="i === 2 ? 110 : 82" class="tus -mx-1.5" :class="i > seen.stars && 'brightness-[.3]'" :style="{ animationDelay: 200 + i * 180 + 'ms' }" /></div>
      <div class="panel tus overflow-hidden text-center" :class="lanes ? 'px-4 py-5 lg:px-6' : 'px-6 pt-13 pb-6'"><h2 class="leading-none" :class="[lanes ? 'text-[30px]' : 'text-[40px]', hud.result === 'win' ? 'text-sun' : 'text-[#f08a74]']">{{ hud.result === 'win' ? 'G‘alaba!' : 'Mag‘lubiyat' }}</h2><p v-if="seen.best" class="display mt-1 text-[19px] text-gold">Yangi rekord</p>
        <div v-if="lanes && sim" class="mt-3 text-left"><p class="-mt-1.5 mb-3 text-center text-soft tabular-nums">{{ `Jang ${clock(hud.clock)} davom etdi` }}</p><ScoreTable :sim="sim" :me="me" :n="hud.tick" /></div>
        <dl v-else class="mt-4 grid grid-cols-3 gap-2 [&>div]:py-2 [&_dd]:text-[24px] [&_dd]:leading-none"><div class="slot"><dt><GIcon i="clock" :size="30" label="Vaqt" class="mx-auto mb-1" /></dt><dd class="display tabular-nums">{{ clock(hud.time) }}</dd></div>
          <div class="slot"><dt><GIcon :i="sim?.has.seek ? 'eye' : sim?.has.team ? 'flag' : 'skull'" :size="30" :label="sim?.has.seek ? sim.pass ? 'Qolganlar' : 'Topilmaganlar' : sim?.has.team ? 'Hisob' : 'Yengilgan dushman'" class="mx-auto mb-1" /></dt><dd class="display tabular-nums">{{ sim?.has.seek ? hud.hidden : sim?.has.team ? `${hud.a}:${hud.b}` : hud.kills }}</dd></div>
          <div class="slot"><dt><GIcon :i="hud.gemMax ? 'chest' : hud.best > 2 ? 'swift' : 'swords'" :size="30" :label="hud.gemMax ? 'Xazina' : hud.best > 2 ? 'Eng uzun ketma-ket zarba' : 'To‘lqin'" class="mx-auto mb-1" /></dt><dd class="display tabular-nums">{{ hud.gemMax ? hud.gems : hud.best > 2 ? hud.best + '×' : hud.wave }}</dd></div></dl>
        <ul v-if="!lanes && stats.length" class="mt-3 grid grid-cols-2 gap-x-5 gap-y-1 text-left text-[15px] tabular-nums"><li v-for="q in stats" :key="q[0]" class="flex justify-between gap-2"><span class="truncate text-soft">{{ q[0] }}</span><b>{{ q[1] }}</b></li></ul>
        <div class="mt-5" :class="lanes ? 'flex flex-wrap justify-center gap-2' : 'space-y-3'"><UiButton v-if="!guest" kind="play" :big="!lanes" :class="lanes ? 'min-w-40' : 'w-full'" :icon="RotateCcw" @click="again">{{ online ? 'Xonaga' : 'Yana' }}</UiButton><p v-else>Xona egasi keyingi o‘yinni boshlaydi.</p><div class="flex gap-2"><UiButton v-if="!online" :class="lanes ? 'min-w-max flex-none px-4' : 'flex-1'" :icon="SlidersHorizontal" @click="change">Rejim va qiyinlik</UiButton><UiButton :class="lanes ? 'min-w-24 flex-none' : 'flex-1'" @click="leave">Chiqish</UiButton></div></div></div></div></div>
    <div v-if="s.stress && bench.done" class="absolute inset-0 z-10 grid place-items-center bg-edge/75 p-4"><div class="panel w-full max-w-sm p-6"><h2 class="text-[28px] leading-tight">{{ ok ? `${ok} ta personaj silliq yuradi` : 'Bu qurilma qiynalyapti' }}</h2><p class="mt-1 text-soft">Xarita, 14 ta minora va otishmalar bilan. 45 FPS va undan yuqorisi silliq.</p>
      <ul class="mt-4 space-y-2"><li v-for="r in bench.res" :key="r.n" class="grid grid-cols-[3rem_1fr_4.5rem] items-center gap-2 tabular-nums"><b class="display text-lg">{{ r.n }}</b><span class="h-5 overflow-hidden rounded-full bg-well"><i class="block h-full" :class="r.fps >= 45 ? 'bg-tile' : 'bg-anor'" :style="{ width: Math.min(100, r.fps / 1.2) + '%' }" /></span><span class="text-right">{{ r.fps }} FPS</span></li></ul>
      <div class="mt-5 flex gap-2"><UiButton class="flex-1" @click="start">Qayta sinash</UiButton><UiButton kind="play" class="flex-1" @click="leave">Yopish</UiButton></div></div></div>
    <!-- O‘yin ichida ushlangan sichqonchaning ko‘rsatkichi va yozuvi -->
    <i ref="curEl" class="pointer-events-none fixed top-0 left-0 z-60 hidden size-8" aria-hidden="true" /><span ref="tipEl" class="pointer-events-none fixed top-0 left-0 z-60 hidden max-w-80 rounded-lg bg-edge px-2.5 py-1.5 text-[14px] leading-snug" aria-hidden="true" />
    <HeroPick v-if="draft.length" ref="chooser" :heroes="draft" :first="unit()?.def.id ?? ''" :side="sim?.players[me]?.side ?? 0" :lanes="lanes" :seek="!!sim?.has.seek" :left="online && lanes ? hud.prep : 0" :busy="busy" @pick="hero" @leave="leave" />
  </div>
</template>
