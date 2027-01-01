<script setup lang="ts">
/** Qahramon tanlash: chapda tanlangan qahramonning butun bo‘yi, o‘ngda hamma yuzlar va uning mahoratlari. */
import { Dices, X } from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { SKILLS, skillOf } from '../domain/items'
import { isRanged } from '../domain/characters'
import { kitOf, MAINS, type Main } from '../domain/kit'
import { CLANS } from '../domain/launch'
import { skillText } from '../domain/spells'
import { TRAITS, traitOf } from '../domain/traits'
import type { CharacterDef } from '../domain/types'
import { characterThumb } from '../engine/thumbs'
import GIcon, { type IconId } from './GIcon.vue'
import SkillIcon from './SkillIcon.vue'
import UiButton from './UiButton.vue'
const p = defineProps<{ heroes: CharacterDef[]; first: string; lanes: boolean; /** Yashirinishda jang mahoratlari yo‘q */ seek: boolean; side: 0 | 1; /** Jangga qolgan vaqt */ left: number; busy: boolean }>(), emit = defineEmits<{ pick: [id: string]; leave: [] }>()
const id = ref(p.heroes.some(c => c.id === p.first) ? p.first : p.heroes[0]?.id ?? ''), who = computed(() => p.heroes.find(c => c.id === id.value)!)
const rows = computed(() => p.seek ? [] : p.lanes ? kitOf(who.value).skills.map((k, i) => ({ k, icon: 'skill' as IconId, name: k.name, text: (k.pass ? 'Doim: ' : i === 3 ? '6-darajadan. ' : '') + skillText(k) })) : [{ k: undefined, icon: 'skill' as IconId, ...TRAITS[traitOf(who.value)] }, { k: undefined, icon: skillOf(who.value) as IconId, ...SKILLS[skillOf(who.value)] }])
/** Uch yo‘lda yuzlar asosiy xususiyati bo‘yicha uch guruhda turadi, boshqa o‘yinlarda bitta ro‘yxat. */
const HUE: Record<Main, string> = { kuch: '#ee8a6a', chaqqon: '#a9d36e', aql: '#8fc0f0' }
const groups = computed(() => p.lanes ? (Object.keys(MAINS) as Main[]).map(m => ({ m, name: MAINS[m].name, L: p.heroes.filter(c => kitOf(c).main === m) })).filter(g => g.L.length) : [{ m: null, name: '', L: p.heroes }])
const spot = ref(0), any = () => { const L = p.heroes.filter(c => c.id !== id.value); id.value = L[Math.floor(Math.random() * L.length)]?.id ?? id.value }; watch(id, () => { spot.value = 0 })
const key = (e: KeyboardEvent) => { if (e.code !== 'Enter' && e.code !== 'NumpadEnter' || p.busy) return; e.preventDefault(); emit('pick', id.value) }; onMounted(() => addEventListener('keydown', key)); onBeforeUnmount(() => removeEventListener('keydown', key))
defineExpose({ done: () => emit('pick', id.value) })
</script>
<template>
  <div class="absolute inset-0 z-20 flex flex-col bg-table" role="dialog" aria-label="Qahramon tanlash">
    <header class="relative z-1 flex items-center gap-3 px-3 py-2 lg:px-8 lg:py-4"><h2 class="text-[21px] leading-none lg:text-[28px]">Qahramon tanlang</h2><p v-if="lanes" class="chip chip-s" :class="side ? 'text-[#f08a74]' : 'text-[#8fd070]'">{{ CLANS[side].name }}</p><p v-if="left > 0" class="chip chip-s tabular-nums thin:hidden">{{ `Jangga ${left} s` }}</p><UiButton small :icon="X" label="Chiqish" class="ml-auto" @click="emit('leave')" /></header>
    <div class="grid min-h-0 flex-1 gap-2.5 px-3 pb-3 thin:grid-rows-[auto_1fr_auto] wide:grid-cols-[minmax(0,34fr)_minmax(0,66fr)] lg:gap-8 lg:px-8 lg:pb-7">
      <!-- Chapda: butun bo‘yi -->
      <section v-if="who" class="pod relative flex min-h-0 overflow-hidden rounded-3xl thin:h-42 wide:flex-col" :class="{ 'pod-q': side && lanes }">
        <div class="relative min-h-0 thin:w-36 thin:shrink-0 wide:flex-1"><img :key="who.id" :src="characterThumb(who, 'big')" alt="" class="turt absolute inset-0 size-full object-contain object-bottom" draggable="false"></div>
        <div class="flex min-w-0 flex-1 flex-col justify-center p-3 wide:flex-none lg:p-5 short:py-2"><h3 class="truncate text-[23px] leading-tight lg:text-[34px]">{{ who.name }}</h3><p class="text-[14px] text-soft lg:text-[16px]"><span v-if="lanes" :style="{ color: HUE[kitOf(who).main] }">{{ MAINS[kitOf(who).main].name }}, </span>{{ isRanged(who) ? 'uzoqdan uradi' : 'yaqindan uradi' }}</p>
          <dl class="mt-1.5 flex gap-4 text-[14px] leading-tight tabular-nums lg:text-[16px] [&_dt]:text-[12px] [&_dt]:text-soft [&_dd]:font-semibold"><div><dt>Jon</dt><dd>{{ who.stats.hp }}</dd></div><div><dt>Zarba</dt><dd>{{ who.stats.damage }}</dd></div><div><dt>Zirh</dt><dd>{{ who.stats.armor }}%</dd></div></dl></div>
      </section>
      <!-- O‘ngda: yuzlar, mahoratlar, tanlash -->
      <div class="bar min-h-0 space-y-2 overflow-y-auto p-0.75 wide:col-start-2 wide:row-start-1 wide:pb-46 short:grid short:grid-cols-[repeat(auto-fill,minmax(48px,1fr))] short:content-start short:gap-1.5 short:space-y-0 short:pb-34 lg:space-y-4" ><div v-for="g in groups" :key="g.name" class="short:contents"><h3 v-if="g.m" class="mb-1 text-[14px] leading-none short:hidden lg:mb-1.5 lg:text-[16px]" :style="{ color: HUE[g.m] }">{{ g.name }}</h3>
        <ul class="grid short:contents grid-cols-[repeat(auto-fill,minmax(54px,1fr))] gap-1.5 lg:grid-cols-[repeat(auto-fill,minmax(80px,1fr))] lg:gap-2"><li v-for="c in g.L" :key="c.id"><button type="button" :aria-pressed="id === c.id" :aria-label="c.name" :title="c.name" class="yuz block aspect-square w-full overflow-hidden rounded-xl" @click="id = c.id" @dblclick="emit('pick', c.id)"><img :src="characterThumb(c, 'face')" alt="" class="size-full object-cover" draggable="false"></button></li></ul></div></div>
      <div class="flex flex-col gap-2 wide:col-start-2 wide:row-start-1 wide:self-end wide:bg-table wide:pt-3 lg:gap-3">
        <div v-if="rows.length"><div class="grid gap-1.5" :class="rows.length > 2 ? 'grid-cols-4' : 'grid-cols-2'" role="group" aria-label="Mahoratlar"><button v-for="(r, i) in rows" :key="r.name" type="button" :aria-pressed="spot === i" class="flex min-w-0 items-center gap-2 rounded-xl px-2 py-1.5 text-left text-[13px] leading-tight thin:flex-col thin:gap-1 thin:px-1 thin:text-center thin:text-[11.5px] lg:text-[15px]" :class="spot === i ? 'bg-well-2' : 'bg-edge/50 hover:bg-well-2'" @click="spot = i" @pointerenter="$event.pointerType === 'mouse' && (spot = i)"><SkillIcon v-if="r.k" :k="r.k" :size="30" tile class="size-9! overflow-hidden rounded-lg lg:size-13!" /><GIcon v-else :i="r.icon" :size="24" class="shrink-0" /><b class="line-clamp-2 min-w-0 font-semibold">{{ r.name }}</b></button></div>
          <p class="mt-1.5 line-clamp-2 h-9 text-[13.5px] leading-tight text-soft lg:h-11 lg:text-[16px]">{{ rows[spot]?.text }}</p></div>
        <div class="flex gap-2"><UiButton :icon="Dices" label="Tasodifiy" @click="any" /><UiButton kind="play" class="min-w-0 flex-1" :disabled="busy" @click="emit('pick', id)">{{ busy ? 'Yuklanmoqda…' : 'Tanlash' }}</UiButton></div>
      </div>
    </div>
  </div>
</template>
<style scoped>
.pod { background: radial-gradient(90% 60% at 50% 62%, rgb(120 160 96 / .34), transparent 70%), linear-gradient(#1b2620, #141c17); }
.pod-q { background: radial-gradient(90% 60% at 50% 62%, rgb(190 84 58 / .3), transparent 70%), linear-gradient(#26191a, #171112); }
.yuz { background: linear-gradient(#3a4a3d, #222d25); box-shadow: inset 0 0 0 1px rgb(255 255 255 / .06); }
.yuz:hover { background: linear-gradient(#51664f, #2e3d32); }
.yuz[aria-pressed=true] { box-shadow: 0 0 0 3px var(--color-sun); background: linear-gradient(#6b8a55, #33452f); }
</style>
