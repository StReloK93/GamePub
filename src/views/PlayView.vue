<script setup lang="ts">
import { ArrowUp, FastForward, Pause, Play, RotateCcw, X } from '@lucide/vue'
import * as THREE from 'three'
import { computed, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import GIcon, { type IconId } from '../components/GIcon.vue'
import StageHost from '../components/StageHost.vue'
import UiButton from '../components/UiButton.vue'
import { gameFrom, TEMPLATES } from '../domain/blocks'
import { starterAssets } from '../domain/assets'
import { starterCharacters } from '../domain/characters'
import { DASH_CD, POWERS, SPIN_CD, type PowerId } from '../domain/powers'
import { Sim, type Cmd, type Fx, type Tower } from '../domain/sim'
import type { AssetDef } from '../domain/types'
import { isRanged } from '../domain/characters'
import { pickPoint, Walker } from '../domain/walk'
import { clone } from '../domain/util'
import { GameScene } from '../engine/gameScene'
import { fitMap, mapCamera } from '../engine/mapCamera'
import { stage } from '../engine/stage'
import { music, play, setCombo } from '../engine/sound'
import { assetThumb, characterThumb } from '../engine/thumbs'
import { useNet } from '../stores/net'
import { useStudio } from '../stores/studio'

const net = useNet(), online = !!net.start, guest = online && net.role === 'guest', me = net.start?.me ?? 0
const s = useStudio(), sim = shallowRef<Sim>(), paused = ref(false), speed = ref(1), armed = ref<AssetDef | null>(null), cell = ref(-1), sel = shallowRef<Tower | null>(null), stick = reactive({ x: 0, y: 0 })
const hud = reactive({ gold: 0, base: 0, baseMax: 0, hp: 0, hpMax: 0, wave: 0, waves: 0, next: -1, gems: 0, gemMax: 0, time: 0, kills: 0, foes: 0, fps: 0, revive: 0, result: '' as '' | 'win' | 'lose', limit: -1, level: 0, cost: -1, refund: 0, dmg: 0, wood: 0, stone: 0, food: 0, eat: 100, arm: 1, armCost: -1, wallOk: false, fireOk: false, days: 0, day: 1, hideT: 0, hidden: 0, seeker: false, caught: false, a: 0, b: 0, offer: [] as PowerId[], xp: 0, need: 0, rank: 0, combo: 0, best: 0, dash: 0, spin: 0, boss: 0, bossMax: 0, bossName: '', powers: {} as Partial<Record<PowerId, number>> })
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
let scene: GameScene | undefined, cam: ReturnType<typeof mapCamera>, tick = 0, acc = 0
const walker = new Walker(); let holdT = 0, holdAt: { x: number; y: number } | null = null
const keys = new Set<string>(), clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`

// Sinov: bir vaqtning o‘zida qancha personaj silliq yurishini o‘lchaydi
const STEPS = [50, 100, 200, 300], bench = reactive({ i: -1, t: 0, frames: 0, res: [] as { n: number; fps: number }[], done: false })

function start() {
  scene?.dispose(); let S: Sim, assets = s.assetMap, look
  if (s.stress) {
    const a = starterAssets(), g = gameFrom(TEMPLATES[0], a); assets = new Map(a.map(x => [x.id, x])); look = assets.get('castle')
    S = new Sim(g, new Map(starterCharacters().map(c => [c.id, c])), assets, { stress: STEPS[0] }); let k = 0
    for (let c = 0; c < g.map.w * g.map.h && S.towers.length < 14; c++) if (S.canBuild(c) && c % 5 === 0) S.build(c, a.filter(x => x.tower)[k++ % 4], true)
    Object.assign(bench, { i: 0, t: 0, frames: 0, res: [], done: false }); stage.adaptive = false
  } else if (net.start) {
    const m = net.start, g = clone(m.game); assets = new Map(m.assets.map(a => [a.id, a])); const b = g.blocks.find(x => x.type === 'base'); look = b && (assets.get(b.p.look as string) ?? m.assets.find(a => a.kind === 'castle'))
    S = new Sim(g, new Map(m.chars.map(c => [c.id, c])), assets, { seed: m.seed, seats: m.seats }); stage.adaptive = true
  } else { const g = clone(s.game); look = s.baseLook(g); S = new Sim(g, s.charMap, s.assetMap, { seed: (Math.random() * 1e6) | 0 }); stage.adaptive = true }
  sim.value = S; scene = new GameScene(S, assets, look, { player: me, side: S.players[me]?.side ?? 0, sound: true }); sent = []; ended = false; walker.stop(); if (import.meta.env.DEV) Object.assign(window, { sim: S }); armed.value = null; cell.value = -1; sel.value = null; paused.value = false; hud.result = ''; fitted = 0; sync()
}
let fitted = 0, sent: Fx[] = [], sendT = 0, snaps = 0, ended = false, lastIn = '', dirty = true
/** Xarita chetida ekranning yarmi bo‘sh qolmasin: kamera biroz o‘rtaga suriladi. */
const look2 = (u: { x: number; z: number }) => { const m = sim.value!.map; return { x: u.x + (m.w / 2 - u.x) * .26, z: u.z + (m.h / 2 - u.z) * .26 } }
const mine = () => sim.value!.players[me], unit = () => mine()?.unit ?? null
/** O‘yinchining har bir amali shu yerdan o‘tadi: yakka o‘yinda darhol, mehmonda xona egasiga yuboriladi. */
function act(c: Cmd) { if (guest) { net.up({ k: 'cmd', c }); return true } const ok = sim.value!.command(me, c); if (!ok) play('no'); sync(); return ok }
function fit() {
  const S = sim.value!, m = S.map; fitMap(m.w, m.h, !unit(), { bottom: S.towerSet.length ? 150 : 0, left: 0 })
  const u = unit(); if (u) { stage.size = Math.min(11, Math.max(7.4, 5.4 * stage.h / stage.w)); const v = look2(u); stage.target.set(v.x, u.y + .4, v.z) }
}
/** Yulduzlar: yutsa bitta, qancha sog‘ qolsa shuncha ko‘p. */
function finish() {
  const S = sim.value!, u = unit(), r = S.baseMax ? S.baseHp / S.baseMax : u && !S.has.seek ? Math.max(0, u.hp) / u.max : 1
  const stars = hud.result !== 'win' ? 0 : r >= .75 ? 3 : r >= .35 ? 2 : 1; seen.value = { stars, best: !online && !s.stress && s.record(stars, Math.floor(S.time), S.kills) }
}
function sync() {
  const S = sim.value!, w = S.waveInfo, h = unit(), t = sel.value, p = mine()
  if (p) { const W = S.cost('wall'), F = S.cost('fire'), k = S.weaponCost(p); Object.assign(hud, { ...p.bag, eat: Math.round(p.food), arm: p.level, armCost: k, wallOk: p.bag.wood >= W.wood, fireOk: p.bag.wood >= F.wood && p.bag.stone >= F.stone, seeker: !!h && S.isSeeker(h), caught: !!h?.caught }) }
  if (p) { const b = S.units.find(u => u.boss && u.dead < 0); Object.assign(hud, { offer: p.offer, xp: p.xp, need: S.need(p), rank: p.rank, combo: p.combo, best: p.best, dash: p.dashCd / DASH_CD, spin: p.spinCd / SPIN_CD, powers: { ...p.powers }, boss: b ? b.hp : 0, bossMax: b?.max ?? 0, bossName: b?.def.name ?? '' }); setCombo(p.combo) }
  Object.assign(hud, { days: S.days, day: S.day, hideT: Math.ceil(S.hideT), hidden: S.has.seek ? S.hidden : 0, a: S.score[p?.side ?? 0], b: S.score[1 - (p?.side ?? 0)] })
  const win = S.game.blocks.find(b => b.type === 'win' && b.p.when === 'time'), lose = S.game.blocks.find(b => b.type === 'lose' && b.p.when === 'time'), lim = win ?? lose
  Object.assign(hud, { gold: S.gold, base: S.baseHp, baseMax: S.baseMax, hp: Math.ceil(h?.hp ?? 0), hpMax: h?.max ?? 0, wave: w?.n ?? 0, waves: w?.of ?? 0, next: w ? Math.ceil(w.next) : -1, gems: S.taken, gemMax: S.gems.length, time: Math.floor(S.time), kills: S.kills, foes: S.enemies, fps: Math.round(stage.fps), revive: h && h.dead >= 0 ? Math.ceil((p?.revive ?? 0) - h.dead) : 0, result: !S.result ? '' : (S.result === 'win') === (p?.side !== 1) ? 'win' : 'lose', limit: lim ? Math.max(0, Number(lim.p.n) - S.time) : -1, level: t?.level ?? 0, cost: t ? S.upgradeCost(t) : -1, refund: t ? S.refund(t) : 0, dmg: t ? Math.round(S.stats(t).damage) : 0 })
}
const canPick = computed(() => !!sim.value?.towerSet.length && !s.stress && (sim.value.players[me]?.side ?? 0) === 0)
function mark() {
  const S = sim.value!; if (sel.value) scene!.select(sel.value.cell, S.stats(sel.value).range); else if (cell.value >= 0) scene!.select(cell.value, armed.value?.tower?.range ?? 0, S.canBuild(cell.value)); else scene!.select(-1, 0)
}
const V = new THREE.Vector3()
/** Ko‘rsatkich ostida nima bor: dushman, buyum yoki yer. */
function under(x: number, y: number) {
  const S = sim.value!, u = unit()!, side = mine().side, kx = stage.w / 2, ky = stage.h / 2, px = stage.h / stage.size; let foe: Sim['units'][0] | null = null, bd = .42 * px
  for (const e of S.units) if (e.team !== side && e.dead < 0 && !e.caught && S.visibleTo(side, e)) { V.set(e.x, e.y + .4, e.z).project(stage.camera); const d = Math.hypot(V.x * kx + kx - x, (ky - V.y * ky - y) * .75); if (d < bd) { bd = d; foe = e } }
  const r = stage.ray(x, y), m = S.map, p = pickPoint(m, r.origin, r.direction); let item = -1, near = 1e9
  if (!foe) m.items.forEach((id, c) => { if (!id) return; const q = S.center(c), d = Math.hypot(q.x - (p?.x ?? q.x), q.z - (p?.z ?? q.z)); if (d > 1.6) return; V.set(q.x, q.y, q.z).project(stage.camera); const sx = V.x * kx + kx, sy = ky - V.y * ky, h = .8 * px * Math.cos(stage.pitch); if (Math.abs(sx - x) < .32 * px && y < sy + .25 * px && y > sy - h) { const k = Math.hypot(q.x - u.x, q.z - u.z) * .001 - sy; if (k < near) { near = k; item = c } } })
  return { foe, item, p }
}
/** Bosilgan joyga yuradi: dushman bo‘lsa ortidan boradi, daraxt yoki tosh bo‘lsa yoniga. */
function go(x: number, y: number, drag = false) {
  const S = sim.value!, u = unit(); if (!u || u.dead >= 0 || u.caught || S.result) return
  const t = under(x, y)
  if (t.foe && !drag) { walker.chase(t.foe.id, S.isSeeker(u) ? .3 : isRanged(u.def) ? 3.9 : .95); scene!.mark(t.foe, true); return }
  const q = t.item >= 0 && !drag ? S.center(t.item) : t.p; if (!q) return
  walker.go(S.map, u, q, S.blocked); const e = walker.path.at(-1); if (e && !drag) scene!.mark({ ...e, y: S.groundAt(e.x, e.z) }, false)
}
function hold(x: number, y: number, first: boolean) {
  const S = sim.value!, c = canPick.value ? scene!.map.pick(S.map, stage.ray(x, y)) : -1
  if (first) { holdAt = null; if (armed.value || (c >= 0 && S.towerAt(c))) return; go(x, y); holdT = 0 }
  else if (!armed.value) holdAt = { x, y }
}
function hover(x: number, y: number) {
  if (armed.value) { cell.value = scene!.map.pick(sim.value!.map, stage.ray(x, y)); mark(); return }
  if (!unit()) return; const t = under(x, y); scene!.hover = t.foe?.id ?? -1; stage.canvas.style.cursor = t.foe || t.item >= 0 ? 'pointer' : ''
}
function tap(x: number, y: number, mouse = false) {
  const S = sim.value!; if (S.result) return
  if (unit() && !armed.value) { const c = canPick.value ? S.towerAt(scene!.map.pick(S.map, stage.ray(x, y))) : null; sel.value = null; cell.value = -1; if (!c) { mark(); sync(); if (!mouse) go(x, y); return } }
  if (!canPick.value) return
  const c = scene!.map.pick(S.map, stage.ray(x, y)), t = S.towerAt(c); sel.value = null
  if (t) { sel.value = t; armed.value = null; cell.value = -1 }
  else if (c >= 0 && armed.value) { if (S.canBuild(c) && S.gold >= armed.value.tower!.price && act({ t: 'build', c, id: armed.value.id })) { cell.value = -1; if (S.gold < armed.value.tower!.price) armed.value = null } else { s.say(S.canBuild(c) ? 'Oltin yetmaydi' : 'Bu yerga qurib bo‘lmaydi'); cell.value = c } }
  else if (c >= 0 && S.canBuild(c)) cell.value = cell.value === c ? -1 : c
  else { cell.value = -1; if (c >= 0) s.say('Bu yerga qurib bo‘lmaydi') }
  mark(); sync()
}
function card(d: AssetDef) {
  const S = sim.value!; sel.value = null
  if (S.gold < d.tower!.price) return s.say('Oltin yetmaydi')
  if (cell.value >= 0 && S.canBuild(cell.value) && act({ t: 'build', c: cell.value, id: d.id })) { cell.value = -1; armed.value = null } else armed.value = armed.value === d ? null : d
  mark(); sync()
}
const make = (k: 'wall' | 'fire') => { if (!act({ t: 'make', k })) s.say((k === 'wall' ? hud.wallOk : hud.fireOk) ? 'Oldingizda bo‘sh joy yo‘q' : 'Resurs yetmaydi, daraxt va tosh yig‘ing') }
const forge = () => { if (!act({ t: 'weapon' })) s.say('Tosh yetmaydi') }, eat = () => { if (!act({ t: 'eat' })) s.say(hud.food ? 'Qorningiz to‘q' : 'Meva yo‘q, butalardan tering') }
function up() { act({ t: 'up', c: sel.value!.cell }); mark(); sync() }
function sell() { act({ t: 'sell', c: sel.value!.cell }); sel.value = null; mark(); sync() }

function frame(dt: number) {
  const S = sim.value!, froze = !online && scene!.stop > 0; scene!.stop = Math.max(0, scene!.stop - dt); if (fitted !== stage.w * 1e4 + stage.h) { fitted = stage.w * 1e4 + stage.h; fit() }
  const kx = +(keys.has('KeyD') || keys.has('ArrowRight')) - +(keys.has('KeyA') || keys.has('ArrowLeft')), ky = +(keys.has('KeyW') || keys.has('ArrowUp')) - +(keys.has('KeyS') || keys.has('ArrowDown'))
  const ix = kx || stick.x, iy = ky || stick.y, a = stage.yaw; let inp = { x: Math.cos(a) * ix - Math.sin(a) * iy, z: -Math.sin(a) * ix - Math.cos(a) * iy }
  const hero = unit(); if (hero) {
    if (ix || iy || hero.dead >= 0 || hero.caught) { walker.stop(); holdAt = null }
    else { if (holdAt && (holdT -= dt) <= 0) { holdT = .12; go(holdAt.x, holdAt.y, true) } if (!paused.value) { const w = walker.steer(S.map, hero, dt * speed.value, S.units, S.blocked); if (w) inp = w } }
    scene!.trail = walker.path; mine().input = inp
  }
  if (guest) {
    S.glide(dt); if ((sendT += dt) > .06) { sendT = 0; const q = { x: +inp.x.toFixed(2), z: +inp.z.toFixed(2) }, k = q.x + ',' + q.z; if (k !== lastIn) { lastIn = k; net.up({ k: 'in', ...q }) } }
  } else if (!paused.value && !(hud.offer.length && !online)) { acc = Math.min(acc + dt * speed.value * (froze ? .08 : 1), .2 * speed.value); const h = 1 / 60; while (acc >= h) { S.step(Math.min(acc, 1 / 30)); acc -= Math.min(acc, 1 / 30) } }
  if (online && !guest) {
    dirty ||= S.mapDirty; sent.push(...S.fx); if ((sendT += dt) > .075) { sendT = 0; const full = dirty || snaps++ % 20 === 0; dirty = false; net.toAll({ k: 'snap', d: S.snapshot(full), fx: sent.slice(-40) }); sent = [] }
  }
  const u = unit(); if (u) { const k = 1 - Math.exp(-dt * 6); const v = look2(u); stage.target.x += (v.x - stage.target.x) * k; stage.target.z += (v.z - stage.target.z) * k; stage.target.y += (u.y + .4 - stage.target.y) * k }
  if (S.result && !ended) { ended = true; sync(); finish(); music('off'); play(hud.result === 'lose' ? 'lose' : 'win') } else if (!S.result) music(s.stress ? 'off' : S.has.seek ? 'sneak' : S.day < .5 ? 'night' : S.enemies ? 'battle' : 'calm')
  for (const f of S.fx) if (f.type === 'die' && S.has.gold && f.s !== 9) loot('coin', 'gold', f.x, f.y, f.z); else if (f.type === 'coin') loot('chest', 'gems', f.x, f.y, f.z)
    else if (f.type === 'pick' && f.color) loot(f.color === '#a9744a' ? 'wood' : f.color === '#b4bcc2' ? 'stone' : 'meat', f.color === '#a9744a' ? 'wood' : f.color === '#b4bcc2' ? 'stone' : 'food', f.x, f.y, f.z)
  stage.light(S.day); scene!.draw(paused.value || hud.offer.length && !online ? 0 : dt * speed.value * (froze ? .15 : 1)); stage.shake = Math.max(scene!.shake, stage.shake * Math.exp(-dt * 11)); scene!.shake = 0
  if ((tick += dt) > .12) { tick = 0; sync() }
  if (s.stress && !bench.done) { bench.t += dt; if (bench.t > .7) bench.frames++; if (bench.t >= 3.2) { bench.res.push({ n: STEPS[bench.i], fps: Math.round(bench.frames / (bench.t - .7)) }); bench.frames = bench.t = 0; if (++bench.i >= STEPS.length) bench.done = true; else S.setStress(STEPS[bench.i]) } }
}
const pick = (i: number) => { if (act({ t: 'pick', i })) { const p = hud.offer[i]; if (p) play('power') } }, power = (id: PowerId) => POWERS.find(p => p.id === id)!
const owned = computed(() => POWERS.filter(p => hud.powers[p.id])), portrait = computed(() => { const u = sim.value?.players[me]?.unit; return u ? characterThumb(u.def, 'head') : '' }), skills = computed(() => hud.hpMax > 0 && !sim.value?.has.seek && !hud.result)
const chips = computed(() => { const S = sim.value; if (!S) return []; const L: { id: string; i: IconId; v: string | number; name: string; low?: boolean }[] = []
  if (S.has.gold) L.push({ id: 'gold', i: 'coin', v: hud.gold, name: 'Oltin' }); if (hud.gemMax) L.push({ id: 'gems', i: 'chest', v: `${hud.gems}/${hud.gemMax}`, name: 'Xazina' })
  if (S.has.gather) L.push({ id: 'wood', i: 'wood', v: hud.wood, name: 'Yog‘och' }, { id: 'stone', i: 'stone', v: hud.stone, name: 'Tosh' }); if (S.has.hunger) L.push({ id: 'food', i: 'meat', v: hud.eat + '%', name: 'To‘qlik', low: hud.eat < 25 })
  if (S.has.seek) L.push({ id: 'hid', i: 'eye', v: hud.hidden, name: 'Topilmaganlar' }); if (hud.kills && !S.has.seek && !S.has.team) L.push({ id: 'kills', i: 'skull', v: hud.kills, name: 'Yengilgan dushman' }); return L })
watch(() => hud.wave, (n, o) => { if (n > o && !sim.value?.has.gather) shout(`${n}-to‘lqin`, n === hud.waves ? 'Oxirgisi!' : '') })
watch(() => hud.bossName, (n, o) => { if (n && !o) shout(n, 'Boshliq keldi', true) })
watch(() => hud.day > .5, d => { if (sim.value?.has.night) shout(d ? `${hud.days + 1}-kun` : 'Tun tushdi', d ? 'Yig‘ing va quring' : 'Ehtiyot bo‘ling', !d) })
const touch = matchMedia('(pointer: coarse)').matches
const typing = (e: KeyboardEvent) => (e.target as HTMLElement).tagName === 'INPUT'
const kd = (e: KeyboardEvent) => { if (typing(e) || e.repeat && !e.code.startsWith('Arrow')) return; if (hud.offer.length && /^Digit[123]$/.test(e.code)) { pick(+e.code[5] - 1); return } if (e.code === 'Space') { e.preventDefault(); if (!hud.result && !online) paused.value = !paused.value } else if (e.code === 'Escape') { if (armed.value || sel.value || cell.value >= 0) { armed.value = null; sel.value = null; cell.value = -1; mark() } else if (!online) paused.value = true } else if (e.code === 'Digit1' && sim.value!.has.craft) make('wall'); else if (e.code === 'Digit2' && sim.value!.has.craft) make('fire'); else if (e.code === 'Digit3' && hud.armCost > 0) forge(); else if (e.code === 'ShiftLeft' || e.code === 'KeyF') act({ t: 'dash' }); else if (e.code === 'KeyQ') act({ t: 'spin' }); else if (e.code === 'KeyE' && sim.value!.has.hunger) eat(); else { if (e.code.startsWith('Arrow')) e.preventDefault(); keys.add(e.code) } }
const ku = (e: KeyboardEvent) => keys.delete(e.code), hide = () => { keys.clear(); if (document.hidden && !hud.result && !online) paused.value = true }
const leave = () => { if (!online) s.view = s.playFrom; else if (guest) { net.leave(); s.view = 'games' } else net.finish() }
const again = () => { if (online) net.finish(); else start() }
onMounted(() => {
  start(); stage.onFrame = frame
  if (guest) net.on.snap = (d, fx) => { sim.value!.apply(d); sim.value!.fx.push(...fx) }
  else if (online) { net.on.input = (i, x, z) => { const p = sim.value!.players[i]; if (p) p.input = { x, z } }; net.on.cmd = (i, c) => sim.value!.command(i, c); net.on.left = i => { const p = sim.value!.players[i]; if (p) { p.input = { x: 0, z: 0 }; p.gone = true } } }
  const hero = !!unit()
  cam = mapCamera({ size: () => [sim.value!.map.w, sim.value!.map.h], onTap: (x, y, mouse) => { holdAt = null; tap(x, y, mouse) }, onHover: hover, onHold: hero ? hold : undefined, onRelease: () => { holdAt = null }, onStick: hero ? (dx, dy) => { const l = Math.hypot(dx, dy), k = l > 8 ? Math.min(1, l / 46) / l : 0; stick.x = dx * k; stick.y = -dy * k } : undefined })
  addEventListener('keydown', kd); addEventListener('keyup', ku); document.addEventListener('visibilitychange', hide)
})
onBeforeUnmount(() => { clearTimeout(bt); stage.canvas.style.cursor = ''; net.on.snap = net.on.input = net.on.cmd = net.on.left = undefined; stage.onFrame = null; cam.dispose(); scene?.dispose(); stage.light(1); stage.adaptive = true; removeEventListener('keydown', kd); removeEventListener('keyup', ku); document.removeEventListener('visibilitychange', hide) })
const ok = computed(() => bench.res.filter(r => r.fps >= 45).at(-1)?.n ?? 0)
</script>
<template>
  <div class="fixed inset-0 z-30 overflow-hidden bg-table">
    <StageHost class="absolute inset-0" />
    <!-- Yuqori qator: portret va jon, o‘rtada to‘lqin, o‘ngda tugmalar -->
    <div class="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5 lg:p-4">
      <div v-if="!s.stress" class="min-w-0">
        <div v-if="hud.hpMax" class="flex items-start">
          <div class="medal z-1 size-18 shrink-0 lg:size-26"><div class="ich" :class="hud.hp < hud.hpMax * .3 && 'bg-anor!'"><img v-if="portrait" :src="portrait" alt="" class="size-full object-cover"></div><b v-if="hud.need" class="display absolute -bottom-2.5 left-1/2 z-1 grid h-6 min-w-6 -translate-x-1/2 place-items-center border border-[#d3b272] bg-[#1b1613] px-1 text-[14px] leading-none text-[#f4e7c8]" :title="`${hud.rank + 1}-daraja`">{{ hud.rank + 1 }}</b></div>
          <div class="-ml-3 w-36 pt-3 lg:-ml-4 lg:w-56 lg:pt-5">
            <div class="jon h-7 lg:h-9" role="meter" aria-label="Jon" :aria-valuenow="hud.hp" aria-valuemin="0" :aria-valuemax="hud.hpMax"><div class="ich"><i class="bg-[#c9b48c] transition-[width] duration-500" :style="{ width: hud.hp / hud.hpMax * 100 + '%' }" /><i class="qon" :style="{ width: hud.hp / hud.hpMax * 100 + '%' }" /><b class="absolute inset-0 grid place-items-center text-[15px] leading-none outlined tabular-nums lg:text-[17px]">{{ hud.hp }} / {{ Math.round(hud.hpMax) }}</b></div></div>
            <div v-if="hud.need" class="jon mt-0.5 h-3 w-[86%] [--q:5px]" role="meter" aria-label="Keyingi daraja" :aria-valuenow="hud.xp" aria-valuemin="0" :aria-valuemax="hud.need"><div class="ich"><i class="bronza transition-[width] duration-200" :style="{ width: hud.xp / hud.need * 100 + '%' }" /></div></div>
          </div>
        </div>
        <div v-if="hud.baseMax" class="flex items-center" :class="hud.hpMax ? 'mt-5' : ''"><GIcon i="castle" disc :size="hud.hpMax ? 44 : 62" class="z-1" /><div class="jon -ml-2.5 h-7" :class="hud.hpMax ? 'w-30' : 'w-36 lg:w-56'" role="meter" aria-label="Baza" :aria-valuenow="hud.base" aria-valuemin="0" :aria-valuemax="hud.baseMax"><div class="ich"><i class="pulat transition-[width]" :style="{ width: hud.base / hud.baseMax * 100 + '%' }" /><b :key="hud.base" class="turt absolute inset-0 grid place-items-center text-[15px] leading-none outlined tabular-nums">{{ hud.base }}</b></div></div></div>
        <dl class="mt-4 flex max-w-56 flex-wrap gap-x-3 gap-y-1 lg:max-w-80"><div v-for="c in chips" :key="c.id" :title="c.name" :data-c="c.id" class="flex items-center gap-1" :class="c.low && 'qalt'"><dt><GIcon :i="c.i" disc :size="34" :label="c.name" /></dt><dd :key="String(c.v)" class="turt text-[20px] leading-none outlined tabular-nums" :class="c.low && 'text-anor!'">{{ c.v }}</dd></div></dl>
        <ul v-if="owned.length" class="mt-2 flex max-w-52 flex-wrap gap-1"><li v-for="p in owned" :key="p.id" class="relative" :title="`${p.name}: ${hud.powers[p.id]}`"><GIcon :i="p.id" disc :size="32" :label="p.name" /><b class="display absolute -right-1 -bottom-1.5 text-[13px] outlined">{{ hud.powers[p.id] }}</b></li></ul>
      </div><span v-else />
      <div class="flex shrink-0 flex-col items-end gap-2">
        <div class="pointer-events-auto flex gap-1.5"><UiButton v-if="!s.stress && !online" small label="Tezlik" @click="speed = speed === 1 ? 2 : speed === 2 ? 4 : 1"><span class="tabular-nums">{{ speed }}×</span></UiButton><UiButton v-if="!s.stress && !online" small :icon="paused ? Play : Pause" :label="paused ? 'Davom etish' : 'To‘xtatib turish'" @click="paused = !paused" /><UiButton v-else small :icon="X" label="O‘yindan chiqish" @click="leave" /></div>
        <div v-if="!s.stress" class="flex items-center gap-1.5">
          <template v-if="sim?.has.team"><b class="text-[30px] leading-none outlined tabular-nums" aria-label="Hisob"><span class="text-[#9db3bf]">{{ hud.a }}</span> : <span class="text-[#d9705f]">{{ hud.b }}</span></b></template>
          <template v-else-if="sim?.has.night"><GIcon :i="hud.day > .5 ? 'sun' : 'moon'" disc :size="38" /><b class="text-[21px] leading-none outlined">{{ hud.days + 1 }}-kun</b></template>
          <template v-else-if="hud.waves"><GIcon i="swords" disc :size="38" label="To‘lqin" /><b class="text-[23px] leading-none outlined tabular-nums">{{ hud.wave }}/{{ hud.waves }}</b></template>
        </div>
        <div v-if="hud.limit >= 0" class="flex items-center gap-1.5"><GIcon i="clock" disc :size="38" label="Qolgan vaqt" /><b class="text-[21px] leading-none outlined tabular-nums" :class="hud.limit < 10 && 'text-[#d9705f]!'">{{ clock(hud.limit) }}</b></div>
      </div>
    </div>
    <!-- Boshliq joni -->
    <div v-if="hud.bossMax && !hud.result" class="tus pointer-events-none absolute inset-x-0 top-42 mx-auto w-72 max-w-[78vw] text-center lg:top-4 lg:w-120 lg:max-w-[34vw]"><GIcon i="skull" :size="34" class="relative z-1 mx-auto -mb-2 block" /><div><div class="taxt h-6" role="meter" aria-label="Boshliq joni" :aria-valuenow="hud.boss" aria-valuemin="0" :aria-valuemax="hud.bossMax"><div class="ich"><i class="qon absolute inset-y-0 left-0 transition-[width]" :style="{ width: hud.boss / hud.bossMax * 100 + '%' }" /></div></div><b class="mt-1.5 block text-[18px] leading-none outlined">{{ hud.bossName }}</b></div></div>
    <p v-if="s.data.settings.fps || s.stress" class="pointer-events-none absolute top-34 right-2 rounded-sm bg-edge/80 px-2 py-1 text-sm tabular-nums lg:right-4">{{ hud.fps }} FPS, {{ s.stress ? STEPS[Math.min(bench.i, 3)] : hud.foes }} personaj</p>
    <span v-for="f in flies" :key="f.id" :ref="el => el && !(el as HTMLElement).dataset.go && ((el as HTMLElement).dataset.go = '1', land(el as Element, f))" class="pointer-events-none absolute z-5" :style="{ left: f.x + 'px', top: f.y + 'px' }"><GIcon :i="f.i" :size="30" /></span>

    <!-- O‘rtadagi xabarlar -->
    <div v-if="banner.text && !hud.result && !hud.offer.length" :key="banner.id" class="zarb pointer-events-none absolute inset-x-0 top-[27dvh] text-center" role="status"><b class="block text-[42px] leading-none outlined lg:text-[64px]" :class="banner.bad ? 'text-[#d9705f]!' : 'text-[#ece1ca]!'">{{ banner.text }}</b><span v-if="banner.sub" class="mt-2 block text-[20px] italic outlined lg:text-[26px]">{{ banner.sub }}</span></div>
    <div v-if="hud.combo > 2 && !hud.result && !hud.offer.length" class="pointer-events-none absolute top-[42dvh] right-3 text-right lg:right-6"><b :key="hud.combo" class="turt block text-[36px] leading-none text-sun! outlined lg:text-[48px]">{{ hud.combo }}×</b><span class="text-[17px] outlined">ketma-ket</span></div>
    <p v-if="hud.revive && !hud.result" class="absolute inset-x-0 top-1/3 px-4 text-center text-[28px] outlined">{{ hud.revive }} soniyada tirilasiz</p>
    <div v-if="(stick.x || stick.y)" class="pointer-events-none absolute bottom-36 left-1/2 size-24 -translate-x-1/2 rounded-full border-2 border-[#d9cdb4]/50"><i class="absolute top-1/2 left-1/2 size-10 rounded-full border border-edge bg-[#d9cdb4]/90" :style="{ transform: `translate(calc(-50% + ${stick.x * 32}px), calc(-50% + ${-stick.y * 32}px))` }" /></div>
    <div v-if="hud.hideT > 0 && !hud.result" class="pointer-events-none absolute inset-0 flex items-start justify-center px-4 pt-[22dvh] text-center" :class="hud.seeker && 'bg-deep'"><p class="text-[28px] leading-tight outlined">{{ hud.seeker ? 'Ular yashirinyapti, kuting' : 'Yashirining! O‘t ichi yoki quti ortiga' }}<b :key="hud.hideT" class="turt block text-[96px] leading-none">{{ hud.hideT }}</b></p></div>
    <p v-if="hud.caught && !hud.result" class="pointer-events-none absolute inset-x-0 top-1/3 text-center text-[40px] text-[#d9705f]! outlined">Sizni topishdi</p>

    <!-- Pastki qator: qurish, yasash, mahorat -->
    <div v-if="!s.stress && !hud.result && !hud.offer.length" class="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2.5 p-2.5 pb-4 lg:p-5">
      <p v-if="hud.hpMax && !canPick && hud.time < 7" class="max-w-md rounded-sm bg-edge/80 px-3 py-1.5 text-center text-[15px]">Yurish: kerakli joyni bosing, yo‘lni o‘zi topadi{{ touch ? '. Ekranni bosib sursangiz ham bo‘ladi.' : '. W A S D ham ishlaydi.' }} {{ sim?.has.seek ? '' : sim?.has.gather ? 'Daraxt yoki tosh yonida to‘xtasangiz, o‘zi yig‘adi.' : 'Zarbani qahramonning o‘zi beradi.' }}</p>
      <div v-if="skills" class="flex gap-3 self-end lg:mb-5" :class="!canPick && !sim?.has.craft && !sim?.has.hunger && 'lg:self-center'">
        <button v-for="k in ([{ t: 'spin', name: 'Charx zarba', key: 'Q', cd: hud.spin }, { t: 'dash', name: 'Sakrab qochish', key: 'Shift', cd: hud.dash }] as const)" :key="k.t" type="button" class="medal pointer-events-auto size-18 transition-[filter] hover:brightness-125 active:brightness-75 lg:size-20" :class="k.cd > 0 && 'medal-past brightness-75'" :aria-label="k.name" :title="`${k.name} (${k.key})`" @click="act({ t: k.t })"><span class="ich"><GIcon :i="k.t" :size="38" /></span><i v-if="k.cd > 0" class="absolute inset-1 rounded-full" :style="{ background: `conic-gradient(rgb(5 4 4 / .78) ${k.cd * 360}deg, transparent 0)` }" /><kbd v-if="!touch" class="absolute -bottom-5 left-1/2 -translate-x-1/2 font-sans text-[12px] font-semibold text-pale [text-shadow:0 1px 3px #000]">{{ k.key }}</kbd></button>
      </div>
      <UiButton v-if="hud.next > 0 && !hud.foes" kind="play" class="pointer-events-auto" :icon="FastForward" @click="act({ t: 'next' })">Keyingi to‘lqin: {{ hud.next }}</UiButton>
      <div v-if="sel" class="panel tus pointer-events-auto flex max-w-full items-center gap-3 p-2.5 pr-3"><img :src="assetThumb(sel.def)" alt="" class="slot size-18 object-contain"><div><b class="display block text-[19px] leading-tight">{{ sel.def.name }}</b><p class="mt-0.5 flex items-center gap-1 text-[15px]"><GIcon v-for="i in hud.level" :key="i" i="star" :size="16" /><GIcon i="sword" :size="18" class="ml-1.5" label="Zarba" />{{ hud.dmg }}</p>
        <div class="mt-1.5 flex gap-2"><UiButton v-if="hud.cost >= 0" kind="play" small :icon="ArrowUp" label="Kuchaytirish" :disabled="hud.gold < hud.cost" @click="up"><GIcon i="coin" :size="20" />{{ hud.cost }}</UiButton><span v-else class="self-center text-soft">Eng yuqori daraja</span><UiButton small @click="sell">Sotish<GIcon i="coin" :size="20" />{{ hud.refund }}</UiButton></div></div></div>
      <div v-if="(sim?.has.craft || sim?.has.hunger) && !sel" class="no-bar pointer-events-auto flex max-w-full gap-2 overflow-x-auto pb-1 [&>button]:flex [&>button]:h-21 [&>button]:w-20 [&>button]:shrink-0 [&>button]:flex-col [&>button]:items-center [&>button]:justify-center [&>button]:text-[15px] [&>button]:leading-tight">
        <template v-if="sim.has.craft"><button type="button" class="slot hover:bg-well-2" :class="!hud.wallOk && 'opacity-70'" @click="make('wall')"><GIcon i="wall" :size="32" />Devor<span class="flex items-center gap-0.5 tabular-nums"><GIcon i="wood" :size="16" label="yog‘och" />{{ sim.cost('wall').wood }}</span></button>
          <button type="button" class="slot hover:bg-well-2" :class="!hud.fireOk && 'opacity-70'" @click="make('fire')"><GIcon i="fire" :size="32" />Gulxan<span class="flex items-center gap-0.5 tabular-nums"><GIcon i="wood" :size="16" label="yog‘och" />{{ sim.cost('fire').wood }}<GIcon i="stone" :size="16" label="tosh" />{{ sim.cost('fire').stone }}</span></button>
          <button type="button" class="slot hover:bg-well-2" :disabled="hud.armCost < 0" :class="hud.stone < hud.armCost && 'opacity-70'" @click="forge"><GIcon i="sword" :size="32" />Qurol {{ hud.arm }}<span class="flex items-center gap-0.5 tabular-nums"><template v-if="hud.armCost > 0"><GIcon i="stone" :size="16" label="tosh" />{{ hud.armCost }}</template><template v-else>eng zo‘r</template></span></button></template>
        <button v-if="sim.has.hunger" type="button" class="slot hover:bg-well-2" :class="!hud.food && 'opacity-70'" @click="eat"><GIcon i="meat" :size="32" />Yeyish<span class="tabular-nums">{{ hud.food }} ta</span></button>
      </div>
      <template v-if="canPick && !sel">
        <p v-if="armed || cell >= 0 || !sim!.towers.length" class="rounded-sm bg-edge/80 px-3 py-1 text-center text-[15px]">{{ armed ? 'Endi quriladigan joyni bosing' : cell >= 0 ? 'Endi minorani tanlang' : 'Minorani tanlang, keyin xaritadan joyini bosing' }}</p>
        <div class="panel no-bar pointer-events-auto flex max-w-full gap-1.5 overflow-x-auto p-2"><button v-for="t in sim!.towerSet" :key="t.id" type="button" :aria-pressed="armed === t" :aria-label="`${t.name}, ${t.tower!.price} oltin`" :title="t.name" class="w-19 shrink-0 pb-1 text-center sm:w-24" :class="[armed === t ? 'slot-on -translate-y-1' : 'slot hover:bg-well-2', hud.gold < t.tower!.price && 'opacity-50']" @click="card(t)"><img :src="assetThumb(t)" alt="" class="mx-auto size-15 object-contain sm:size-19" draggable="false"><span class="display flex items-center justify-center gap-1 text-[18px] leading-none tabular-nums"><GIcon i="coin" :size="20" />{{ t.tower!.price }}</span></button></div>
      </template>
    </div>

    <!-- Kuch tanlash -->
    <div v-if="hud.offer.length && !hud.result" class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 bg-edge/75 p-4">
      <div class="tus text-center"><h2 class="text-[38px] leading-none outlined lg:text-[52px]">{{ hud.rank + 1 }}-daraja</h2><p class="mt-1 text-[21px] outlined">Bitta kuch tanlang</p></div>
      <div class="flex w-full max-w-3xl flex-col gap-3 sm:flex-row"><button v-for="(o, i) in hud.offer" :key="o" type="button" class="panel tus flex flex-1 items-center gap-4 overflow-hidden p-3 text-left hover:bg-well-2 active:translate-y-1 sm:flex-col sm:gap-2 sm:p-5 sm:text-center" :style="{ animationDelay: i * 70 + 'ms' }" @click="pick(i)">
        <span class="medal size-19 shrink-0 sm:size-27"><span class="ich"><GIcon :i="o" class="size-11 sm:size-15" /></span></span><span><b class="display block text-[23px] leading-tight sm:text-[26px]">{{ power(o).name }}</b><span class="block text-[16px] leading-snug">{{ power(o).text }}</span><span class="mt-1.5 flex gap-1 sm:justify-center" :aria-label="`${hud.powers[o] ?? 0} / ${power(o).max}`"><i v-for="n in power(o).max" :key="n" class="size-2.5 rotate-45 border border-rim" :class="n <= (hud.powers[o] ?? 0) ? 'bg-sun' : n === (hud.powers[o] ?? 0) + 1 ? 'bg-tile-2' : 'bg-well'" /></span></span></button></div>
    </div>

    <div v-if="paused && !hud.result" class="absolute inset-0 z-10 grid place-items-center bg-edge/75 p-4"><div class="panel tus w-full max-w-xs overflow-hidden"><div class="strip" /><div class="space-y-3 p-5"><h2 class="mb-4 text-center text-[34px] leading-none">To‘xtatildi</h2><UiButton kind="play" class="w-full" :icon="Play" @click="paused = false">Davom etish</UiButton><UiButton class="w-full" :icon="RotateCcw" @click="start">Boshidan boshlash</UiButton><UiButton class="w-full" :icon="X" @click="leave">Chiqish</UiButton></div></div></div>
    <div v-if="hud.result" class="absolute inset-0 z-10 grid place-items-center bg-edge/75 p-4"><div class="w-full max-w-sm" role="alert">
      <div class="relative z-1 -mb-9 flex items-end justify-center"><GIcon v-for="i in 3" :key="i" i="star" :size="i === 2 ? 110 : 82" class="tus -mx-1.5" :class="i > seen.stars && 'brightness-[.3]'" :style="{ animationDelay: 200 + i * 180 + 'ms' }" /></div>
      <div class="panel tus overflow-hidden px-6 pt-13 pb-6 text-center"><h2 class="text-[40px] leading-none" :class="hud.result === 'win' ? 'text-sun' : 'text-[#d9705f]'">{{ hud.result === 'win' ? 'G‘alaba!' : 'Mag‘lubiyat' }}</h2><p v-if="seen.best" class="display mt-1 text-[19px] text-tile-2">Yangi rekord</p>
        <dl class="mt-4 grid grid-cols-3 gap-2 [&>div]:py-2 [&_dd]:text-[24px] [&_dd]:leading-none"><div class="slot"><dt><GIcon i="clock" :size="30" label="Vaqt" class="mx-auto mb-1" /></dt><dd class="display tabular-nums">{{ clock(hud.time) }}</dd></div>
          <div class="slot"><dt><GIcon :i="sim?.has.seek ? 'eye' : sim?.has.team ? 'flag' : 'skull'" :size="30" :label="sim?.has.seek ? 'Topilmaganlar' : sim?.has.team ? 'Hisob' : 'Yengilgan dushman'" class="mx-auto mb-1" /></dt><dd class="display tabular-nums">{{ sim?.has.seek ? hud.hidden : sim?.has.team ? `${hud.a}:${hud.b}` : hud.kills }}</dd></div>
          <div class="slot"><dt><GIcon :i="hud.gemMax ? 'chest' : hud.best > 2 ? 'swift' : 'swords'" :size="30" :label="hud.gemMax ? 'Xazina' : hud.best > 2 ? 'Eng uzun ketma-ket zarba' : 'To‘lqin'" class="mx-auto mb-1" /></dt><dd class="display tabular-nums">{{ hud.gemMax ? hud.gems : hud.best > 2 ? hud.best + '×' : hud.wave }}</dd></div></dl>
        <div class="mt-5 space-y-3"><UiButton v-if="!guest" kind="play" big class="w-full" :icon="RotateCcw" @click="again">{{ online ? 'Xonaga' : 'Yana' }}</UiButton><p v-else>Xona egasi keyingi o‘yinni boshlaydi.</p><div class="flex gap-2"><UiButton v-if="!online" class="flex-1" @click="s.view = 'rules'">Qoidalar</UiButton><UiButton class="flex-1" @click="leave">Chiqish</UiButton></div></div></div></div></div>
    <div v-if="s.stress && bench.done" class="absolute inset-0 z-10 grid place-items-center bg-edge/75 p-4"><div class="panel w-full max-w-sm p-6"><h2 class="text-[28px] leading-tight">{{ ok ? `${ok} ta personaj silliq yuradi` : 'Bu qurilma qiynalyapti' }}</h2><p class="mt-1 text-soft">Xarita, 14 ta minora va otishmalar bilan. 45 FPS va undan yuqorisi silliq.</p>
      <ul class="mt-4 space-y-2"><li v-for="r in bench.res" :key="r.n" class="grid grid-cols-[3rem_1fr_4.5rem] items-center gap-2 tabular-nums"><b class="display text-lg">{{ r.n }}</b><span class="h-5 overflow-hidden rounded-sm border border-rim bg-well"><i class="block h-full" :class="r.fps >= 45 ? 'bg-tile' : 'bg-anor'" :style="{ width: Math.min(100, r.fps / 1.2) + '%' }" /></span><span class="text-right">{{ r.fps }} FPS</span></li></ul>
      <div class="mt-5 flex gap-2"><UiButton class="flex-1" @click="start">Qayta sinash</UiButton><UiButton kind="play" class="flex-1" @click="leave">Yopish</UiButton></div></div></div>
  </div>
</template>
