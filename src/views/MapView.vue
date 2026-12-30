<script setup lang="ts">
import { BrushCleaning, Flag, Hand, Mountain, PaintRoller, Redo2, Ruler, TreePine, Undo2, Wand } from '@lucide/vue'
import * as THREE from 'three'
import { computed, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import StageHost from '../components/StageHost.vue'
import UiButton from '../components/UiButton.vue'
import UiModal from '../components/UiModal.vue'
import UiSlider from '../components/UiSlider.vue'
import { find } from '../domain/blocks'
import { generateMap, GROUNDS, MAX_LEVEL, PATH, resizeMap, route, THEMES, WATER, type Theme } from '../domain/map'
import type { GameMap, Ground } from '../domain/types'
import { clamp, clone } from '../domain/util'
import { fitMap, mapCamera } from '../engine/mapCamera'
import { MapScene } from '../engine/mapScene'
import { drape } from '../engine/terrain'
import { stage } from '../engine/stage'
import { assetThumb } from '../engine/thumbs'
import { useStudio } from '../stores/studio'

type Tool = 'move' | 'ground' | 'level' | 'item' | 'mark' | 'erase'
const TOOLS: { id: Tool; name: string; icon: Component }[] = [{ id: 'move', name: 'Surish', icon: Hand }, { id: 'ground', name: 'Yer', icon: PaintRoller }, { id: 'level', name: 'Tepalik', icon: Mountain }, { id: 'item', name: 'Buyum', icon: TreePine }, { id: 'mark', name: 'Belgi', icon: Flag }, { id: 'erase', name: 'O‘chirish', icon: BrushCleaning }]
const s = useStudio(), tool = ref<Tool>('ground'), ground = ref<Ground>(1), up = ref(true), brush = ref(1), items = computed(() => s.data.assets.filter(a => a.kind !== 'castle' && a.kind !== 'tower')), item = ref('pine'), mark = ref<'start' | 'base' | 'spawn'>('start')
const MARKS = [{ id: 'start', name: 'Dushman joyi' }, { id: 'base', name: 'Baza' }, { id: 'spawn', name: 'Qahramon joyi' }] as const
const hint = computed(() => ({ move: 'Xaritani suring. Yaqinlashtirish: g‘ildirak yoki ikki barmoq.', ground: 'Kataklar ustidan yurgizib bo‘yang. “Yo‘l” dushman yuradigan yo‘lni chizadi.', level: up.value ? 'Bosgan katak bir pog‘ona ko‘tariladi.' : 'Bosgan katak bir pog‘ona tushadi.', item: 'Tanlangan buyumni qo‘yish uchun katakni bosing.', mark: 'Belgini qo‘yish uchun katakni bosing.', erase: 'Buyumlarni olib tashlash uchun ustidan yurgizing.' })[tool.value])
const map = computed(() => s.game.map), needPath = computed(() => s.game.blocks.some(b => b.type === 'waves' && b.p.to === 'base'))
const way = computed(() => route(map.value))
const status = computed(() => !needPath.value ? '' : map.value.start < 0 ? 'Dushman chiqadigan joyni belgilang' : map.value.base < 0 ? 'Baza joyini belgilang' : way.value.ok ? '' : 'Dushman bazaga yetolmaydi, yo‘lni ulang')

const undo = ref<GameMap[]>([]), redo = ref<GameMap[]>([])
let before: GameMap | null = null, touched = new Set<number>(), changed = false
let scene: MapScene, cam: ReturnType<typeof mapCamera>, cursor: THREE.Mesh, dirtyT = true, dirtyI = true
const set = (m: GameMap) => { s.game.map = m; s.game.updated = Date.now(); dirtyT = dirtyI = true }
const commit = (old: GameMap) => { undo.value.push(old); if (undo.value.length > 60) undo.value.shift(); redo.value = [] }
function back() { const m = undo.value.pop(); if (m) { redo.value.push(clone(map.value)); set(m) } }
function forth() { const m = redo.value.pop(); if (m) { undo.value.push(clone(map.value)); set(m) } }

function apply(x: number, y: number) {
  const m = map.value, c = scene.pick(m, stage.ray(x, y)); if (c < 0) return
  const R = (tool.value === 'ground' || tool.value === 'level' || tool.value === 'erase') && brush.value === 3 ? 1 : 0, cx = c % m.w, cz = (c / m.w) | 0
  for (let z = cz - R; z <= cz + R; z++) for (let X = cx - R; X <= cx + R; X++) {
    if (X < 0 || z < 0 || X >= m.w || z >= m.h) continue
    const i = z * m.w + X; if (touched.has(i)) continue; touched.add(i)
    if (tool.value === 'ground') { if (m.ground[i] === ground.value) continue; m.ground[i] = ground.value; if (ground.value === WATER || ground.value === PATH) m.items[i] = null; if (ground.value === WATER) for (const k of ['start', 'base', 'spawn'] as const) if (m[k] === i) m[k] = -1; dirtyT = true }
    else if (tool.value === 'level') { const v = clamp(m.level[i] + (up.value ? 1 : -1), 0, MAX_LEVEL); if (v === m.level[i]) continue; m.level[i] = v; dirtyT = true }
    else if (tool.value === 'item') { if (m.ground[i] === WATER || i === m.start || i === m.base || i === m.spawn || m.items[i] === item.value) continue; m.items[i] = item.value }
    else if (tool.value === 'erase') { if (!m.items[i]) continue; m.items[i] = null }
    else if (tool.value === 'mark') { if (m.ground[i] === WATER || m[mark.value] === i) continue; for (const k of ['start', 'base', 'spawn'] as const) if (k !== mark.value && m[k] === i) return s.say('Bu katakda boshqa belgi bor'); m.items[i] = null; m[mark.value] = i }
    changed = dirtyI = true
  }
}
const fit = () => fitMap(map.value.w, map.value.h, false, { bottom: 170, left: 0 })
const gen = ref(false), theme = ref<Theme>('forest'), gw = ref(16), gh = ref(12)
function make() { const old = clone(map.value); set(generateMap({ w: gw.value, h: gh.value, theme: theme.value, path: needPath.value, hide: !!find(s.game, 'seek'), wild: !!find(s.game, 'gather'), seed: (Math.random() * 1e6) | 0 }, s.data.assets)); commit(old); gen.value = false; fit() }
const sizing = ref(false)
function resize() { const old = clone(map.value); set(resizeMap(map.value, gw.value, gh.value)); commit(old); sizing.value = false; fit() }
const openWith = (k: 'gen' | 'size') => { gw.value = map.value.w; gh.value = map.value.h; (k === 'gen' ? gen : sizing).value = true }
const key = (e: KeyboardEvent) => { if ((e.target as HTMLElement).tagName === 'INPUT' || !(e.ctrlKey || e.metaKey)) return; if (e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? forth() : back() } else if (e.code === 'KeyY') { e.preventDefault(); forth() } }

function build() { scene?.dispose(); scene = new MapScene(stage.scene, stage.quality.hi, stage.quality.shadows); scene.showSpawn = scene.showEdge = true; dirtyT = dirtyI = true }
onMounted(() => {
  build(); stage.light(1); fit()
  cursor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 8, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: .45, depthWrite: false })); cursor.visible = false; cursor.renderOrder = 3; stage.scene.add(cursor)
  cam = mapCamera({
    size: () => [map.value.w, map.value.h], paint: () => tool.value !== 'move',
    onDown: () => { before = clone(map.value); touched = new Set(); changed = false }, onPaint: apply,
    onUp: () => { if (changed && before) { commit(before); s.game.updated = Date.now() } before = null },
    onHover: (x, y) => { const i = tool.value === 'move' ? -1 : scene.pick(map.value, stage.ray(x, y)); cursor.visible = i >= 0; if (i >= 0) { drape(cursor, scene.relief, i % map.value.w + .5, ((i / map.value.w) | 0) + .5, brush.value === 3 && ['ground', 'level', 'erase'].includes(tool.value) ? 3 : 1) } },
  })
  stage.onFrame = dt => {
    scene.tick(dt)
    if (dirtyT) { scene.setTerrain(map.value); dirtyT = false }
    if (dirtyI) { scene.showSpawn = !!(find(s.game, 'hero') ?? find(s.game, 'seek') ?? find(s.game, 'team')) || tool.value === 'mark'; scene.setItems(map.value, s.assetMap, s.baseLook(s.game) ?? s.assetMap.get('castle')); dirtyI = false }
  }
  addEventListener('keydown', key)
})
onBeforeUnmount(() => { removeEventListener('keydown', key); cam.dispose(); scene.dispose(); stage.scene.remove(cursor); cursor.geometry.dispose(); stage.onFrame = null })
watch(() => s.game.id, () => { undo.value = []; redo.value = []; dirtyT = dirtyI = true; fit() })
watch(tool, () => (dirtyI = true)); watch(() => s.data.settings.quality, build)
</script>
<template>
  <div class="relative h-full">
    <StageHost class="absolute inset-0" />
    <div class="absolute top-3 left-3 flex gap-2"><UiButton :icon="Undo2" label="Orqaga" :disabled="!undo.length" @click="back" /><UiButton :icon="Redo2" label="Oldinga" :disabled="!redo.length" @click="forth" /></div>
    <div class="absolute top-3 right-3 flex gap-2"><UiButton :icon="Ruler" label="Xarita o‘lchami" @click="openWith('size')"><span class="tabular-nums">{{ map.w }}×{{ map.h }}</span></UiButton><UiButton kind="main" :icon="Wand" label="Avto xarita yaratish" @click="openWith('gen')"><span class="max-sm:hidden">Avto xarita</span></UiButton></div>
    <p v-if="status" role="status" class="absolute top-18 left-1/2 w-max max-w-[92%] -translate-x-1/2 slot bg-anor! px-4 py-2 text-center text-[15px] font-medium">{{ status }}</p>

    <div class="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-2 p-2 lg:p-4">
      <p class="rounded-sm bg-edge/80 px-3 py-1 text-center text-[14px]">{{ hint }}</p>
      <div class="pointer-events-auto max-w-full overflow-hidden panel p-2">
        <div v-if="tool !== 'move' && tool !== 'erase'" class="no-bar mb-2 flex gap-1.5 overflow-x-auto border-b border-line pb-2">
          <template v-if="tool === 'ground'"><button v-for="g in GROUNDS" :key="g.id" type="button" :aria-pressed="ground === g.id" class="flex h-11 shrink-0 items-center gap-2 rounded-sm px-2.5 text-[15px]" :class="ground === g.id ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="ground = g.id"><span class="size-7 rounded-sm ring-1 ring-rim ring-inset" :style="{ background: g.top }" />{{ g.name }}</button></template>
          <template v-else-if="tool === 'level'"><UiButton kind="ghost" :on="up" @click="up = true">Ko‘tarish</UiButton><UiButton kind="ghost" :on="!up" @click="up = false">Tushirish</UiButton></template>
          <template v-else-if="tool === 'item'"><button v-for="a in items" :key="a.id" type="button" :aria-pressed="item === a.id" :aria-label="a.name" :title="a.name" class="size-14 shrink-0 rounded-sm" :class="item === a.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="item = a.id"><img :src="assetThumb(a)" alt="" class="size-full object-contain" draggable="false"></button></template>
          <template v-else><UiButton v-for="m in MARKS" :key="m.id" kind="ghost" :on="mark === m.id" @click="mark = m.id">{{ m.name }}</UiButton></template>
          <div v-if="tool === 'ground' || tool === 'level'" class="ml-auto flex shrink-0 gap-1 border-l border-line pl-1.5"><UiButton kind="ghost" :on="brush === 1" label="Kichik mo‘yqalam" @click="brush = 1"><span class="size-2.5 rounded-xs bg-current" /></UiButton><UiButton kind="ghost" :on="brush === 3" label="Katta mo‘yqalam" @click="brush = 3"><span class="size-5 rounded-sm bg-current" /></UiButton></div>
        </div>
        <div class="flex justify-center gap-1" role="toolbar" aria-label="Asboblar">
          <button v-for="t in TOOLS" :key="t.id" type="button" :aria-pressed="tool === t.id" class="display flex h-15 min-w-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-sm text-[13px] sm:w-20" :class="tool === t.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="tool = t.id"><component :is="t.icon" :size="22" aria-hidden="true" />{{ t.name }}</button>
        </div>
      </div>
    </div>

    <UiModal v-if="gen" title="Avto xarita" @close="gen = false">
      <div class="space-y-4"><div class="grid grid-cols-2 gap-2"><UiButton v-for="t in THEMES" :key="t.id" :on="theme === t.id" @click="theme = t.id">{{ t.name }}</UiButton></div>
        <UiSlider v-model="gw" label="Eni" :min="8" :max="32" :step="1" unit=" katak" /><UiSlider v-model="gh" label="Bo‘yi" :min="8" :max="32" :step="1" unit=" katak" /><p class="text-[15px] text-soft">Hozirgi xarita o‘rniga yangisi chiziladi. Yoqmasa, “Orqaga” tugmasi eskisini qaytaradi.</p><UiButton kind="main" class="w-full" @click="make">Xarita yaratish</UiButton></div>
    </UiModal>
    <UiModal v-if="sizing" title="Xarita o‘lchami" @close="sizing = false">
      <div class="space-y-4"><UiSlider v-model="gw" label="Eni" :min="8" :max="32" :step="1" unit=" katak" /><UiSlider v-model="gh" label="Bo‘yi" :min="8" :max="32" :step="1" unit=" katak" /><UiButton kind="main" class="w-full" @click="resize">O‘lchamni o‘zgartirish</UiButton></div>
    </UiModal>
  </div>
</template>
