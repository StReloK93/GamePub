<script lang="ts">
import { reactive as keep } from 'vue'
import type { Shape } from '../domain/paint'
/** Sahifadan chiqib qaytganda asbob, tarix va kamera joyida turadi. */
const HIST = new Map<string, { undo: GameMap[]; redo: GameMap[] }>()
const kept = keep({ tool: 'ground' as Tool, ground: 1 as Ground, brush: 1, item: 'pine', grid: true, shape: 'brush' as Shape, mixing: false, mix: ['pine', 'oak', 'rock'] as string[], dense: .35 }), seen = { id: '', x: 0, z: 0, size: 0, w: 0, h: 0 }
type Tool = 'move' | 'ground' | 'level' | 'item' | 'mark' | 'erase' | 'fort'
</script>
<script setup lang="ts">
import { Brush, BrushCleaning, Castle, CircleQuestionMark, Dices, PaintBucket, Pipette, Shapes, Slash, Square, Flag, Grid3x3, Hand, Maximize, Mountain, PaintRoller, Redo2, Ruler, TreePine, Undo2, Wand } from '@lucide/vue'
import * as THREE from 'three'
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, toRaw, toRefs, watch, type Component } from 'vue'
import StageHost from '../components/StageHost.vue'
import UiButton from '../components/UiButton.vue'
import UiModal from '../components/UiModal.vue'
import UiSlider from '../components/UiSlider.vue'
import { find } from '../domain/blocks'
import { CORE, fortKey, fortSize, fortsOf } from '../domain/forts'
import { generateMap, PLANS, THEMES, type PlanId, type Theme } from '../domain/levels'
import { gatesOf, GROUNDS, MAX_LEVEL, PATH, resizeMap, route, WATER } from '../domain/map'
import { boxCells, brushCells, fillCells, lineCells } from '../domain/paint'
import type { FortSpot, GameMap, Ground } from '../domain/types'
import { clamp, clone, hash } from '../domain/util'
import { fitMap, mapCamera } from '../engine/mapCamera'
import { MapScene } from '../engine/mapScene'
import { drape } from '../engine/terrain'
import { stage } from '../engine/stage'
import { ST } from '../engine/style'
import { arrived } from '../engine/models'
import { assetThumb, mapThumb } from '../engine/thumbs'
import { useStudio } from '../stores/studio'

const ALL: { id: Tool; name: string; icon: Component }[] = [{ id: 'move', name: 'Surish', icon: Hand }, { id: 'ground', name: 'Yer', icon: PaintRoller }, { id: 'level', name: 'Tepalik', icon: Mountain }, { id: 'item', name: 'Buyum', icon: TreePine }, { id: 'mark', name: 'Belgi', icon: Flag }, { id: 'erase', name: 'O‘chirish', icon: BrushCleaning }, { id: 'fort', name: 'Istehkom', icon: Castle }]
const s = useStudio(), { tool, ground, brush, item, grid, shape, mixing, mix, dense } = toRefs(kept), up = ref(true), items = computed(() => s.game.assets.filter(a => a.kind !== 'castle' && a.kind !== 'tower')), mark = ref<'start' | 'gates' | 'base' | 'spawn'>('start')
/** Uch yo‘l jangida minora, kazarma va kristall ham suriladi. */
const lanes = computed(() => find(s.game, 'lanes')), TOOLS = computed(() => ALL.filter(t => t.id !== 'fort' || lanes.value)), both = ref(true), held = ref(-1), forts = shallowRef<FortSpot[]>([])
/** Binolar joyini hisoblash og‘ir: faqat bosish tugaganda yangilanadi, chizayotganda emas. */
const refort = () => { forts.value = lanes.value ? fortsOf(toRaw(s.game.map), !!(lanes.value.p.forts as string[]).length) : []; dirtyI = true }
const fortName = (f?: FortSpot) => !f ? '' : f.tier === CORE ? 'Kristall' : f.rax !== undefined ? f.rax ? 'Kamonchilar kazarmasi' : 'Piyodalar kazarmasi' : f.tier === 4 ? 'Kristall minorasi' : `${f.tier}-minora`
const look = (f: FortSpot) => { const b = lanes.value!, S = (b.p.forts as string[]).map(i => s.assetMap.get(i)).filter(a => !!a?.tower), at = (id: string) => s.assetMap.get(id); return f.tier === CORE ? at(b.p.core as string) ?? [...s.assetMap.values()].find(a => a.kind === 'castle') : f.rax !== undefined ? at('kazarma') : f.tier === 4 ? S.at(-1) : S[Math.min(f.tier, S.length) - 1] }
const fortAt = (c: number) => { const w = map.value.w, L = forts.value; let b = -1, bd = 2.3; L.forEach((f, i) => { const d = Math.hypot(f.cell % w - c % w, ((f.cell / w) | 0) - ((c / w) | 0)); if (d < bd) { bd = d; b = i } }); return b }
/** Binoni suradi. Ikkala tomon birga yoqilgan bo‘lsa, raqibdagi jufti ham ko‘zgudagidek suriladi. */
function carry(m: GameMap, k: number, c: number) {
  const L = clone(forts.value), f = L[k]; if (!f || f.cell === c) return; const bad = (q: number, me: FortSpot[]) => m.ground[q] === WATER || q === m.spawn || q === m.start || L.some(o => !me.includes(o) && Math.hypot(o.cell % m.w - q % m.w, ((o.cell / m.w) | 0) - ((q / m.w) | 0)) < 2)
  const N = m.w * m.h - 1, n = L.slice(0, k).filter(o => fortKey(o) === fortKey(f)).length, last = lanes.value && (m.lanes?.length ?? 1) - 1 || 0, twin = both.value ? L.filter(o => o.team !== f.team && o.tier === f.tier && o.rax === f.rax && o.lane === (f.lane < 0 ? -1 : last - f.lane))[n] : undefined
  const all = twin ? [f, twin] : [f]; if (bad(c, all) || (twin && bad(N - c, all))) return; f.cell = c; if (twin) twin.cell = N - c; for (const q of all) m.items[q.cell] = null; m.forts = L; changed = dirtyI = true; forts.value = L
}
function reset() { if (!map.value.forts) return; const old = clone(map.value), m = clone(map.value); delete m.forts; set(m); commit(old); held.value = -1 }
const SHAPES: { id: Shape; name: string; icon: Component; key: string }[] = [{ id: 'brush', name: 'Mo‘yqalam', icon: Brush, key: 'B' }, { id: 'line', name: 'To‘g‘ri chiziq', icon: Slash, key: 'L' }, { id: 'box', name: 'To‘rtburchak', icon: Square, key: 'R' }, { id: 'fill', name: 'To‘ldirish', icon: PaintBucket, key: 'T' }]
const DENSE = [{ v: .15, name: 'Siyrak' }, { v: .35, name: 'O‘rtacha' }, { v: .7, name: 'Zich' }]
const KEYS = [['1 dan 7 gacha', 'Asbob tanlash'], ['B, L, R, T', 'Mo‘yqalam, chiziq, to‘rtburchak, to‘ldirish'], ['I yoki Alt + bosish', 'Namuna olish'], ['[ va ]', 'Mo‘yqalam o‘lchami'], ['Ctrl + Z, Ctrl + Y', 'Orqaga, oldinga'], ['W A S D, bo‘shliq, o‘ng tugma', 'Xaritani surish'], ['G', 'Kataklar'], ['F', 'Butun xarita']]
const MARKS = [{ id: 'start', name: 'Asosiy darvoza' }, { id: 'gates', name: 'Qo‘shimcha darvoza' }, { id: 'base', name: 'Baza' }, { id: 'spawn', name: 'Qahramon joyi' }] as const
const touch = matchMedia('(pointer: coarse)').matches
const hint = computed(() => picking.value ? 'Namuna olish uchun xaritadagi yer yoki buyumni bosing.' : draws.value && shape.value === 'fill' ? 'Bosgan joyingizga o‘xshash, tutash kataklar birdan o‘zgaradi.' : draws.value && shape.value !== 'brush' ? `${shape.value === 'line' ? 'Chiziq' : 'To‘rtburchak'}ning bir uchini bosib, ikkinchi uchigacha suring.` : tool.value === 'item' && mixing.value ? 'Bir nechta buyumni belgilang, ustidan yurgizsangiz aralash sochiladi.' : ({ move: touch ? 'Xaritani bir barmoq bilan suring, ikki barmoq bilan yaqinlashtiring.' : 'Xaritani suring. Boshqa asbobda ham o‘ng tugma yoki W A S D bilan surasiz.', ground: `Kataklar ustidan yurgizib bo‘yang.${ground.value === PATH ? ' Dushman shu yo‘ldan yuradi.' : touch ? ' Ikki barmoq xaritani suradi.' : ''}`, level: up.value ? 'Bosgan katak bir pog‘ona ko‘tariladi.' : 'Bosgan katak bir pog‘ona tushadi.', item: `${s.assetMap.get(item.value)?.name ?? 'Buyum'}: katakni bossangiz qo‘yiladi, yana bossangiz olinadi.`, mark: mark.value === 'gates' ? 'Dushman bu darvozalardan navbat bilan chiqadi. Yana bossangiz, olinadi.' : 'Belgini qo‘yish uchun katakni bosing.', erase: 'Buyumlarni olib tashlash uchun ustidan yurgizing.', fort: held.value >= 0 ? `${fortName(forts.value[held.value])}: yangi joyiga suring yoki o‘sha joyni bosing.` : 'Binoni bosib ushlang va yangi joyiga suring.' })[tool.value])
const map = computed(() => s.game.map), needPath = computed(() => s.game.blocks.some(b => b.type === 'waves' && b.p.to === 'base'))
const way = computed(() => route(map.value))
const status = computed(() => !needPath.value ? '' : map.value.start < 0 ? 'Dushman chiqadigan darvozani belgilang' : map.value.base < 0 ? 'Baza joyini belgilang' : way.value.ok ? '' : 'Dushman bazaga yetolmaydi, yo‘lni ulang')

const past = (id: string) => { if (!HIST.has(id)) HIST.set(id, keep({ undo: [], redo: [] })); return HIST.get(id)! }, hist = computed(() => past(s.game.id))
const undo = computed({ get: () => hist.value.undo, set: v => { hist.value.undo = v } }), redo = computed({ get: () => hist.value.redo, set: v => { hist.value.redo = v } }), off = ref(false)
let before: GameMap | null = null, touched = new Set<number>(), changed = false
let scene: MapScene, cam: ReturnType<typeof mapCamera>, cursor: THREE.Mesh, dirtyT = true, dirtyI = true
const set = (m: GameMap) => { s.game.map = m; s.game.updated = Date.now(); dirtyT = dirtyI = true; refort() }
const commit = (old: GameMap) => { undo.value.push(old); if (undo.value.length > 60) undo.value.shift(); redo.value = [] }
function back() { const m = undo.value.pop(); if (m) { redo.value.push(clone(map.value)); set(m) } }
function forth() { const m = redo.value.pop(); if (m) { undo.value.push(clone(map.value)); set(m) } }

const DRAWS: Tool[] = ['ground', 'level', 'item', 'erase'], draws = computed(() => DRAWS.includes(tool.value)), picking = ref(false), keysOpen = ref(false)
/** Aralash sochishda nima tushishi katakning o‘ziga bog‘liq: chizayotganda miltillamaydi. */
let salt = 0, from = -1, last = -1
const scatter = (i: number) => { const L = mix.value.filter(id => s.assetMap.has(id)); return L.length && hash(i + salt) < dense.value ? L[Math.floor(hash(i * 3 + salt + 7) * L.length)] : '' }
/** Bitta katakka tanlangan asbobni qo‘llaydi. first: bosishning birinchi katagi. */
function paint1(m: GameMap, i: number, first: boolean, many: boolean) {
  if (tool.value === 'ground') { if (m.ground[i] === ground.value) return; m.ground[i] = ground.value; if (ground.value === WATER || ground.value === PATH) m.items[i] = null; if (ground.value === WATER) { for (const k of ['start', 'base', 'spawn'] as const) if (m[k] === i) m[k] = -1; m.gates = m.gates?.filter(g => g !== i) } dirtyT = true }
  else if (tool.value === 'level') { const v = clamp(m.level[i] + (up.value ? 1 : -1), 0, MAX_LEVEL); if (v === m.level[i]) return; m.level[i] = v; dirtyT = true }
  else if (tool.value === 'item') {
    if (m.ground[i] === WATER || gatesOf(m).includes(i) || i === m.base || i === m.spawn) return
    if (mixing.value) { const id = m.items[i] || m.ground[i] === PATH ? '' : scatter(i); if (!id) return; m.items[i] = id }
    else { if (first && !many) off.value = m.items[i] === item.value; if (off.value ? m.items[i] !== item.value : m.items[i] === item.value) return; m.items[i] = off.value ? null : item.value }
  } else if (tool.value === 'erase') { if (!m.items[i]) return; m.items[i] = null }
  changed = dirtyI = true
}
function place(m: GameMap, i: number) {
  if (mark.value === 'gates' && m.gates?.includes(i)) { m.gates = m.gates.filter(g => g !== i); changed = dirtyI = true; return }
  if (m.ground[i] === WATER || m[mark.value] === i) return; if ((mark.value !== 'gates' && m.gates?.includes(i)) || (['start', 'base', 'spawn'] as const).some(k => k !== mark.value && m[k] === i)) return s.say('Bu katakda boshqa belgi bor')
  if (mark.value === 'gates') { if ((m.gates?.length ?? 0) > 4) return s.say('Darvozalar soni yetarli'); m.gates = [...(m.gates ?? []), i] } else m[mark.value] = i; m.items[i] = null; changed = dirtyI = true
}
/** Namuna olish: bosilgan katakdagi buyum yoki yer tanlanadi. */
function pickAt(i: number) { const m = map.value, id = m.items[i]; picking.value = false; if (id && items.value.some(a => a.id === id)) { tool.value = 'item'; item.value = id; mixing.value = false; s.say(s.assetMap.get(id)!.name) } else { tool.value = 'ground'; ground.value = m.ground[i] as Ground; s.say(GROUNDS.find(g => g.id === m.ground[i])!.name) } }
function apply(x: number, y: number) {
  const m = map.value, c = scene.pick(m, stage.ray(x, y)); if (c < 0 || c === last) return; const first = from < 0; if (first) from = c
  if (picking.value || taken) { if (first) { taken = true; pickAt(c) } return }
  if (tool.value === 'fort') { last = c; if (first) { const q = fortAt(c); if (q >= 0) { held.value = q; dirtyI = true; return } } if (held.value >= 0) carry(m, held.value, c); return }
  if (tool.value === 'mark') { if (first) place(m, c); else if (mark.value !== 'gates') { place(m, c) } last = c; return }
  const f = shape.value
  if (f === 'brush') { for (const q of last < 0 ? [c] : lineCells(m, last, c)) for (const i of brushCells(m, q, tool.value === 'item' && !mixing.value ? 1 : brush.value)) if (!touched.has(i)) { const one = !touched.size; touched.add(i); paint1(m, i, one, false) } last = c; return }
  if (f === 'fill') { if (!first) return; const g = m.ground[c], l = m.level[c], it = !!m.items[c], T = tool.value; for (const i of fillCells(m, c, T === 'level' ? i => m.level[i] === l : T === 'item' ? i => m.ground[i] === g && !m.items[i] : T === 'erase' ? i => !!m.items[i] === it : i => m.ground[i] === g)) paint1(m, i, false, true); last = c; return }
  // Chiziq va to‘rtburchak barmoq ko‘tarilguncha qaytadan chiziladi: natija oldindan ko‘rinadi
  if (last >= 0) { const o = before!; m.ground = [...o.ground]; m.level = [...o.level]; m.items = [...o.items]; m.gates = o.gates && [...o.gates]; m.start = o.start; m.base = o.base; m.spawn = o.spawn; dirtyI = true; if (tool.value !== 'item' && tool.value !== 'erase') dirtyT = true; changed = false }
  for (const i of f === 'line' ? lineCells(m, from, c, tool.value === 'item' && !mixing.value ? 1 : brush.value) : boxCells(m, from, c)) paint1(m, i, false, true); last = c
}
let taken = false
const toggleMix = (id: string) => { if (!mixing.value) { item.value = id; return } mix.value = mix.value.includes(id) ? mix.value.filter(x => x !== id) : [...mix.value, id] }
const picked = (id: string) => mixing.value ? mix.value.includes(id) : item.value === id
const fit = () => fitMap(map.value.w, map.value.h, false, stage.h < 460 ? { bottom: 70, left: 0 } : { bottom: 170, left: 0 }, map.value.flat)
const gen = ref(false), theme = ref<Theme>('forest'), plan = ref<PlanId>('ilon'), gw = ref(28), gh = ref(20), seed = ref(1), fits = computed(() => PLANS.filter(p => !needPath.value || p.path))
/** Tanlangan karta oldindan rasmda ko‘rinadi. */
const draft = shallowRef<GameMap>()
watch([gen, theme, plan, gw, gh, seed], () => { if (gen.value) draft.value = generateMap({ w: gw.value, h: gh.value, theme: theme.value, plan: plan.value, path: needPath.value, seed: seed.value }, s.game.assets) })
function setPlan(id: PlanId) { plan.value = id; [gw.value, gh.value] = PLANS.find(p => p.id === id)!.size }
function make() { const old = clone(map.value); set(draft.value!); commit(old); gen.value = false; fit() }
const sizing = ref(false)
function resize() { const old = clone(map.value); set(resizeMap(map.value, gw.value, gh.value)); commit(old); sizing.value = false; fit() }
const openWith = (k: 'gen' | 'size') => { if (k === 'gen') { setPlan(fits.value.some(p => p.id === plan.value) ? plan.value : fits.value[0].id); seed.value = (Math.random() * 1e6) | 0 } else { gw.value = map.value.w; gh.value = map.value.h } (k === 'gen' ? gen : sizing).value = true }
const space = ref(false), keyup = (e: KeyboardEvent) => { if (e.code === 'Space') space.value = false; if (e.key === 'Alt') picking.value = false }
const key = (e: KeyboardEvent) => { if ((e.target as HTMLElement).matches('input, select') || gen.value || sizing.value || keysOpen.value) return; if (e.altKey) { e.preventDefault(); picking.value = true; return } if (!(e.ctrlKey || e.metaKey)) { const n = /^Digit([1-7])$/.exec(e.code); if (n) tool.value = TOOLS.value[+n[1] - 1]?.id ?? tool.value; else if (e.code === 'KeyI') picking.value = !picking.value; else if (SHAPES.some(q => e.code === 'Key' + q.key)) shape.value = SHAPES.find(q => e.code === 'Key' + q.key)!.id; else if (e.key === '?' || e.code === 'F1') { e.preventDefault(); keysOpen.value = true } else if (e.code === 'Escape') picking.value = false; else if (e.code === 'KeyG') grid.value = !grid.value; else if (e.code === 'KeyF') fit(); else if (e.code === 'BracketLeft' || e.code === 'BracketRight') brush.value = clamp(brush.value + (e.code === 'BracketLeft' ? -2 : 2), 1, 5); else if (e.code === 'Space') { e.preventDefault(); space.value = true } return } if (e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? forth() : back() } else if (e.code === 'KeyY') { e.preventDefault(); forth() } }

function build() { scene?.dispose(); scene = new MapScene(stage.scene, stage.quality.hi, stage.quality.shadows); scene.showSpawn = scene.showEdge = true; scene.showGrid = grid.value; dirtyT = dirtyI = true }
watch(arrived, () => { dirtyI = true })
onMounted(() => {
  if (s.pick.mapItem) { tool.value = 'item'; item.value = s.pick.mapItem; s.pick.mapItem = '' } else if (!s.assetMap.has(item.value)) item.value = items.value[0]?.id ?? ''
  refort(); build(); stage.light(1); fit(); if (seen.id === s.game.id && seen.w === map.value.w && seen.h === map.value.h) { stage.target.set(seen.x, stage.target.y, seen.z); stage.size = seen.size }
  cursor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 8, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .45, depthWrite: false })); cursor.visible = false; cursor.renderOrder = 3; stage.scene.add(cursor)
  cam = mapCamera({
    size: () => [map.value.w, map.value.h], paint: () => (tool.value !== 'move' || picking.value) && !space.value, keys: true,
    onDown: () => { before = clone(map.value); touched = new Set(); changed = taken = false; off.value = false; from = last = -1; salt = Math.floor(Math.random() * 9999) }, onPaint: apply,
    onUp: () => { if (changed && before) { commit(before); s.game.updated = Date.now(); if (tool.value !== 'fort') refort() } before = null },
    onHover: (x, y) => { const i = tool.value === 'move' && !picking.value ? -1 : scene.pick(map.value, stage.ray(x, y)); cursor.visible = i >= 0; if (i >= 0) { drape(cursor, scene.relief, i % map.value.w + .5, ((i / map.value.w) | 0) + .5, draws.value && !picking.value && (shape.value === 'brush' || shape.value === 'line') && (tool.value !== 'item' || mixing.value) ? brush.value : 1) } },
  })
  stage.onFrame = dt => {
    scene.tick(dt)
    if (dirtyT) { scene.setTerrain(map.value); dirtyT = false }
    if (dirtyI) { scene.showSpawn = !!(find(s.game, 'hero') ?? find(s.game, 'seek') ?? find(s.game, 'team')) || tool.value === 'mark'; scene.forts = forts.value.flatMap((f, i) => { const def = look(f); return def ? [{ cell: f.cell, def, size: fortSize(f.tier, f.rax, def.model), team: f.team, on: tool.value === 'fort' && i === held.value }] : [] }); scene.setItems(map.value, s.assetMap, s.baseLook(s.game) ?? s.assetMap.get('castle')); dirtyI = false }
  }
  addEventListener('keydown', key); addEventListener('keyup', keyup)
})
onBeforeUnmount(() => { Object.assign(seen, { id: s.game.id, x: stage.target.x, z: stage.target.z, size: stage.size, w: map.value.w, h: map.value.h }); removeEventListener('keydown', key); removeEventListener('keyup', keyup); cam.dispose(); scene.dispose(); stage.scene.remove(cursor); cursor.geometry.dispose(); stage.onFrame = null })
watch(grid, v => { scene.showGrid = v; dirtyT = true }); watch(() => s.game.id, () => { refort(); dirtyT = dirtyI = true; fit() })
watch(tool, () => { dirtyI = true; held.value = -1 }); watch(() => [s.data.settings.quality, ST.anime], () => { build(); stage.light(1) })
</script>
<template>
  <div class="relative h-full">
    <StageHost class="absolute inset-0" />
    <div class="absolute top-3 left-3 flex gap-2 short:top-2 short:left-2"><UiButton :icon="Undo2" label="Orqaga (Ctrl+Z)" :disabled="!undo.length" @click="back" /><UiButton :icon="Redo2" label="Oldinga (Ctrl+Y)" :disabled="!redo.length" @click="forth" /></div>
    <div class="absolute top-17 left-3 flex flex-col gap-2 short:top-2 short:left-27 short:flex-row"><UiButton :icon="Grid3x3" label="Kataklarni ko‘rsatish (G)" :on="grid" @click="grid = !grid" /><UiButton :icon="Maximize" label="Butun xaritani ko‘rish (F)" @click="fit" /><UiButton v-if="!touch" :icon="CircleQuestionMark" label="Tugmalar ro‘yxati (?)" @click="keysOpen = true" /></div>
    <div class="absolute top-3 right-3 flex gap-2 short:top-2 short:right-2"><UiButton :icon="Ruler" label="Xarita o‘lchami" @click="openWith('size')"><span class="tabular-nums">{{ map.w }}×{{ map.h }}</span></UiButton><UiButton kind="main" :icon="Wand" label="Avto xarita yaratish" @click="openWith('gen')"><span class="max-sm:hidden short:hidden">Avto xarita</span></UiButton></div>
    <p v-if="status" role="status" class="absolute top-18 left-1/2 w-max max-w-[92%] -translate-x-1/2 slot bg-anor! px-4 py-2 text-center text-[15px] font-medium">{{ status }}</p>

    <div class="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-2 lg:p-4">
      <p class="rounded-xl bg-glass px-3 py-1 text-center text-[14px] short:hidden">{{ hint }}</p>
      <div class="pointer-events-auto max-w-full overflow-hidden panel p-2 short:flex short:flex-row-reverse short:items-center short:gap-2 short:rounded-2xl short:p-1.5">
        <div v-if="draws" class="no-bar mb-2 flex items-center gap-1 overflow-x-auto short:mb-0 short:shrink-0">
          <UiButton v-for="q in SHAPES" :key="q.id" small kind="ghost" :icon="q.icon" :on="shape === q.id" :label="touch ? q.name : `${q.name} (${q.key})`" @click="shape = q.id" />
          <UiButton small kind="ghost" class="short:hidden" :icon="Pipette" :on="picking" label="Namuna olish (I)" @click="picking = !picking" />
          <UiButton v-if="tool === 'item'" small class="ml-auto text-[14px]! short:hidden" :icon="Shapes" :on="mixing" label="Bir nechta buyumni aralash sochish" @click="mixing = !mixing">Aralash</UiButton>
          <div v-if="(shape === 'brush' || shape === 'line') && tool !== 'item'" class="ml-auto flex shrink-0 gap-1 border-l border-line pl-1 short:hidden"><UiButton v-for="b in [1, 3, 5]" :key="b" small kind="ghost" class="px-1!" :on="brush === b" :label="`Kengligi ${b} katak`" @click="brush = b"><i class="rounded-[3px] bg-current" :style="{ width: 5 + b * 3 + 'px', height: 5 + b * 3 + 'px' }" /></UiButton></div>
        </div>
        <div v-if="tool === 'item' && mixing" class="mb-2 flex items-center gap-1 short:hidden"><template v-if="mixing"><UiButton v-for="d in DENSE" :key="d.v" small kind="ghost" class="px-1.5! text-[14px]!" :on="dense === d.v" @click="dense = d.v">{{ d.name }}</UiButton></template><div v-if="shape === 'brush' || shape === 'line'" class="ml-auto flex shrink-0 gap-1 border-l border-line pl-1"><UiButton v-for="b in [1, 3, 5]" :key="b" small kind="ghost" class="px-1!" :on="brush === b" :label="`Kengligi ${b} katak`" @click="brush = b"><i class="rounded-[3px] bg-current" :style="{ width: 5 + b * 3 + 'px', height: 5 + b * 3 + 'px' }" /></UiButton></div></div>
        <div v-if="tool !== 'move' && tool !== 'erase'" class="no-bar mb-2 flex gap-1.5 overflow-x-auto border-b border-line pb-2 short:mb-0 short:min-w-0 short:border-b-0 short:pb-0">
          <template v-if="tool === 'ground'"><button v-for="g in GROUNDS" :key="g.id" type="button" :aria-pressed="ground === g.id" class="flex h-11 shrink-0 items-center gap-2 rounded-xl px-2.5 text-[15px]" :class="ground === g.id ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="ground = g.id"><span class="size-7 rounded-xl ring-1 ring-rim ring-inset" :style="{ background: g.top }" />{{ g.name }}</button></template>
          <template v-else-if="tool === 'level'"><UiButton kind="ghost" :on="up" @click="up = true">Ko‘tarish</UiButton><UiButton kind="ghost" :on="!up" @click="up = false">Tushirish</UiButton></template>
          <template v-else-if="tool === 'item'"><button v-for="a in items" :key="a.id" type="button" :aria-pressed="picked(a.id)" :aria-label="a.name" :title="a.name" class="w-17 shrink-0 rounded-xl pb-1 text-center text-[12px] leading-tight short:w-14 short:pb-0" :class="picked(a.id) ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="toggleMix(a.id)"><img :src="assetThumb(a)" alt="" class="mx-auto size-13 object-contain short:size-10" draggable="false"><span class="block truncate px-1 short:hidden">{{ a.name }}</span></button></template>
          <template v-else-if="tool === 'fort'"><UiButton kind="ghost" :on="both" @click="both = !both">Ikki tomonda birga</UiButton><UiButton kind="ghost" :disabled="!map.forts" @click="reset">Odatdagi joyiga</UiButton></template>
          <template v-else-if="tool === 'mark'"><UiButton v-for="m in MARKS" :key="m.id" kind="ghost" :on="mark === m.id" @click="mark = m.id">{{ m.name }}</UiButton></template>
        </div>
        <div class="flex justify-center gap-1" role="toolbar" aria-label="Asboblar">
          <button v-for="(t, i) in TOOLS" :key="t.id" type="button" :aria-pressed="tool === t.id" :title="`${t.name} (${i + 1})`" class="display flex h-15 min-w-14 short:h-11 short:min-w-10 short:w-11 short:text-[0px] flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-[13px] sm:w-20" :class="tool === t.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="tool = t.id"><component :is="t.icon" :size="22" aria-hidden="true" />{{ t.name }}</button>
        </div>
      </div>
    </div>

    <UiModal v-if="gen" title="Avto xarita" wide @close="gen = false">
      <div class="grid gap-5 sm:grid-cols-2"><div class="space-y-3 sm:order-2"><div class="sahna aspect-3/2 overflow-hidden rounded-2xl bg-well"><img v-if="draft && mapThumb(draft, s.assetMap, s.baseLook(s.game))" :src="mapThumb(draft, s.assetMap, s.baseLook(s.game))" alt="Yangi xaritaning ko‘rinishi" class="size-full object-cover"></div>
          <UiButton class="w-full" :icon="Dices" @click="seed = (seed + 7919) % 1e6">Boshqacha chizish</UiButton><p class="text-[14px] text-soft">Hozirgi xarita o‘rniga shu chiziladi. Yoqmasa, “Orqaga” tugmasi eskisini qaytaradi.</p><UiButton kind="play" class="w-full" @click="make">Shu xarita bo‘lsin</UiButton></div>
        <div class="space-y-4"><div class="grid gap-1.5"><button v-for="p in fits" :key="p.id" type="button" :aria-pressed="plan === p.id" class="px-3.5 py-2 text-left" :class="plan === p.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="setPlan(p.id)"><b class="display block text-[17px] leading-tight">{{ p.name }}</b><span class="block text-[14px] leading-snug" :class="plan !== p.id && 'text-soft'">{{ p.text }}</span></button></div>
          <div class="grid grid-cols-2 gap-2"><UiButton v-for="t in THEMES" :key="t.id" :on="theme === t.id" @click="theme = t.id">{{ t.name }}</UiButton></div>
          <UiSlider v-model="gw" label="Eni" :min="16" :max="120" :step="1" unit=" katak" /><UiSlider v-model="gh" label="Bo‘yi" :min="16" :max="120" :step="1" unit=" katak" /></div></div>
    </UiModal>
    <UiModal v-if="keysOpen" title="Tugmalar" @close="keysOpen = false"><dl class="space-y-1.5"><div v-for="[k, t] in KEYS" :key="k" class="slot flex items-center justify-between gap-3 px-3 py-2 text-[15px]"><dt>{{ t }}</dt><dd class="shrink-0 font-semibold text-sun">{{ k }}</dd></div></dl></UiModal>
    <UiModal v-if="sizing" title="Xarita o‘lchami" @close="sizing = false">
      <div class="space-y-4"><UiSlider v-model="gw" label="Eni" :min="8" :max="120" :step="1" unit=" katak" /><UiSlider v-model="gh" label="Bo‘yi" :min="8" :max="120" :step="1" unit=" katak" /><UiButton kind="main" class="w-full" @click="resize">O‘lchamni o‘zgartirish</UiButton></div>
    </UiModal>
  </div>
</template>
