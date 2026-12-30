<script setup lang="ts">
import { Copy, Pencil, Play, Plus, Settings, Trash2, Users } from '@lucide/vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import GIcon, { BLOCK_ICON } from '../components/GIcon.vue'
import StageHost from '../components/StageHost.vue'
import UiButton from '../components/UiButton.vue'
import UiModal from '../components/UiModal.vue'
import { BLOCKS, gameFrom, TEMPLATES, type Template } from '../domain/blocks'
import { Sim } from '../domain/sim'
import type { Game } from '../domain/types'
import { clone } from '../domain/util'
import { GameScene } from '../engine/gameScene'
import { fitMap } from '../engine/mapCamera'
import { stage } from '../engine/stage'
import { mapThumb } from '../engine/thumbs'
import { useStudio } from '../stores/studio'
const s = useStudio(), kill = ref<Game | null>(null)
defineEmits<{ settings: [] }>()
const thumb = (g: Game) => mapThumb(g.map, s.assetMap, s.baseLook(g))
const parts = computed(() => [...new Set(s.game.blocks.map(b => b.type))].filter(t => BLOCKS[t].group !== 'end')), record = computed(() => s.data.records?.[s.game.id])
// Yangi o‘yin oynasi: har tur o‘z xaritasi rasmi bilan
const adding = ref(false), kinds = shallowRef<{ t: Template; g: Game }[]>([]), cards = ref<HTMLElement>()
function choose() { kinds.value = kinds.value.length ? kinds.value : TEMPLATES.map(t => ({ t, g: gameFrom(t, s.data.assets) })); adding.value = true }
const reveal = () => nextTick(() => cards.value?.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }))

// Tanlangan o‘yinning jonli ko‘rinishi: qahramon va dushmanlar xaritada yurib turadi
let scene: GameScene | undefined, sim: Sim
function show() { scene?.dispose(); const g = clone(s.game); g.blocks = g.blocks.filter(b => b.type !== 'win' && b.type !== 'lose'); for (const b of g.blocks) { if (b.type === 'waves') { b.p.first = 1 } if (b.type === 'base') b.p.hp = 9999 } sim = new Sim(g, s.charMap, s.assetMap); scene = new GameScene(sim, s.assetMap, s.baseLook(g), { player: -1, side: sim.hiderSide, sound: false }); fit() }
const fit = () => { fitMap(s.game.map.w, s.game.map.h, true, stage.w < 700 ? { bottom: 330, left: 0 } : { bottom: 190, left: stage.w > 1000 ? 330 : 120 }); if (stage.w >= 700) stage.size *= .84 }
let W = 0
onMounted(() => { stage.light(1); show(); reveal(); stage.onFrame = dt => { if (stage.w !== W) { W = stage.w; fit() } sim.step(Math.min(dt, .05)); stage.light(sim.day); scene!.draw(dt) } })
onBeforeUnmount(() => { stage.onFrame = null; scene?.dispose() })
watch(() => s.game.id, () => { show(); reveal() }); watch(() => s.data.settings.quality, show)
</script>
<template>
  <div class="relative h-full overflow-hidden">
    <StageHost class="absolute inset-0" />
    <div class="pointer-events-none absolute inset-0 flex flex-col">
      <div class="flex items-start justify-between gap-2 p-3 lg:p-5">
        <h1 class="text-[27px] leading-[1.02] outlined lg:text-[40px]">O‘yin<br>ustaxonasi</h1>
        <div class="pointer-events-auto flex gap-2"><UiButton :icon="Users" label="Do‘stlar bilan" @click="s.online = true"><span class="max-sm:hidden">Do‘stlar bilan</span></UiButton><UiButton :icon="Settings" label="Sozlamalar" @click="$emit('settings')" /></div>
      </div>
      <div class="mt-auto px-3 lg:px-5">
        <div class="pointer-events-auto w-fit max-w-full">
          <label class="group flex items-center gap-1"><input v-model="s.game.name" aria-label="O‘yin nomi" maxlength="32" class="w-[min(82vw,30rem)] rounded-sm bg-transparent text-[25px]! leading-tight outlined focus:bg-edge/40 lg:text-[34px]!" :style="{ width: `min(80vw, ${s.game.name.length * .56 + .8}em)` }"><Pencil :size="22" aria-hidden="true" class="shrink-0 rounded-sm bg-edge/80 p-1" /></label>
          <ul class="mt-1.5 flex max-w-[min(100%,26rem)] flex-wrap gap-1"><li v-for="t in parts" :key="t" class="flex items-center gap-1 rounded-sm bg-edge/80 py-0.5 pr-2 pl-1 text-[14px]"><GIcon :i="BLOCK_ICON[t]" :size="19" />{{ BLOCKS[t].name }}</li></ul>
          <div class="mt-3 flex items-center gap-2">
            <UiButton kind="play" big :icon="Play" @click="s.play()">O‘ynash</UiButton>
            <span v-if="record" class="ml-1 flex" role="img" :aria-label="`Eng yaxshi natija: ${record.stars} yulduz`"><GIcon v-for="i in 3" :key="i" i="star" :size="30" :class="i > record.stars && 'brightness-0 opacity-45'" /></span>
          </div>
        </div>
      </div>
      <div class="board pointer-events-auto mt-4 border-t border-rim">
        
        <div ref="cards" class="no-bar flex gap-2.5 overflow-x-auto p-3 lg:px-5">
          <button type="button" class="gbtn gbtn-main flex h-26 w-28 shrink-0 flex-col items-center justify-center gap-1 text-[16px] lg:h-30 lg:w-34" @click="choose"><Plus :size="34" :stroke-width="2" aria-hidden="true" />Yangi o‘yin</button>
          <button v-for="g in s.data.games" :key="g.id" type="button" :data-game="g.id" :aria-pressed="g.id === s.game.id" class="relative h-26 w-36 shrink-0 overflow-hidden lg:h-30 lg:w-44" :class="g.id === s.game.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="s.data.current = g.id">
            <img v-if="thumb(g)" :src="thumb(g)" alt="" class="sahna size-full object-cover"><b class="display absolute inset-x-0 bottom-0 truncate px-2 py-1 text-[15px]" :class="g.id === s.game.id ? 'bg-[#2b2116]/90 text-[#f4e7c8]' : 'bg-edge/80 text-pale'">{{ g.name }}</b>
          </button>
          <span class="flex shrink-0 flex-col justify-center gap-1.5"><UiButton small :icon="Copy" label="Tanlangan o‘yindan nusxa olish" @click="s.copyGame(s.game)" /><UiButton small :icon="Trash2" label="Tanlangan o‘yinni o‘chirish" @click="kill = s.game" /></span>
        </div>
      </div>
    </div>
    <UiModal v-if="adding" title="Qanday o‘yin yasaymiz?" wide @close="adding = false">
      <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3"><button v-for="k in kinds" :key="k.t.id" type="button" class="slot flex flex-col overflow-hidden text-left hover:bg-well-2" @click="s.newGame(k.t)"><span class="sahna block aspect-3/2 w-full"><img v-if="thumb(k.g)" :src="thumb(k.g)" alt="" class="size-full object-cover"></span><span class="block px-3 py-2.5"><b class="display block text-[19px] leading-tight">{{ k.t.name }}</b><span class="mt-1 block text-[14px] leading-snug text-soft">{{ k.t.text }}</span></span></button></div>
    </UiModal>
    <UiModal v-if="kill" title="O‘yin o‘chirilsinmi?" @close="kill = null"><p>“{{ kill.name }}” xaritasi va qoidalari bilan butunlay o‘chadi. Personajlar va buyumlar qoladi.</p><div class="mt-5 flex gap-2"><UiButton kind="danger" class="flex-1" @click="s.removeGame(kill.id); kill = null">O‘chirish</UiButton><UiButton class="flex-1" @click="kill = null">Qoldirish</UiButton></div></UiModal>
  </div>
</template>
