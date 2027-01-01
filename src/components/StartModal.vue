<script setup lang="ts">
/** O‘yin oldidan: qaysi karta, qanday o‘ynaladi, qanchalik qiyin, kim bilan. */
import { Play } from '@lucide/vue'
import { computed } from 'vue'
import { find } from '../domain/blocks'
import { heroesOf, needsHero } from '../domain/launch'
import { characterThumb, mapThumb } from '../engine/thumbs'
import { useStudio } from '../stores/studio'
import ControlPick from './ControlPick.vue'
import ModePick from './ModePick.vue'
import UiButton from './UiButton.vue'
import UiModal from './UiModal.vue'
import GIcon, { type IconId } from './GIcon.vue'
import { SKILLS, skillOf } from '../domain/items'
import { TRAITS, traitOf } from '../domain/traits'
import { kitOf, MAINS, TEMPOS } from '../domain/kit'
import { ISTATS, type IStat } from '../domain/items'
const s = useStudio(), heroes = computed(() => needsHero(s.game, s.choice.mode) ? heroesOf(s.game) : []), pic = computed(() => mapThumb(s.game.map, s.assetMap, s.baseLook(s.game), true))
const hero = computed(() => s.choice.hero || String(find(s.game, 'hero')?.p.char ?? heroes.value[0]?.id ?? '')), who = computed(() => s.charMap.get(hero.value)), lanes = computed(() => find(s.game, 'lanes')), kit = computed(() => lanes.value && who.value ? kitOf(who.value) : null)
const gives = (st: Partial<Record<IStat, number>>) => 'Doim: ' + Object.entries(st).map(([k, v]) => `${ISTATS[k as IStat].name.toLowerCase()} +${v}${ISTATS[k as IStat].unit}`).join(', ')
</script>
<template>
  <UiModal :title="s.game.name" wide @close="s.setup = false">
    <div class="space-y-5 short:space-y-3">
      <div class="relative overflow-hidden rounded-2xl bg-well short:hidden"><img v-if="pic" :src="pic" alt="" class="sahna aspect-3/1 w-full object-cover sm:aspect-9/2 short:aspect-5/1"><span v-else class="block aspect-3/1 sm:aspect-9/2" /><p v-if="s.game.text" class="absolute inset-x-0 bottom-0 bg-edge/75 px-3.5 py-1.5 text-[14px] leading-snug">{{ s.game.text }}</p></div>
      <ModePick />
      <section v-if="heroes.length > 1"><h3 class="mb-2 flex items-baseline justify-between gap-3 text-xl">Qahramoningiz<span v-if="who && !kit" class="text-[14px] text-soft tabular-nums">Joni {{ who.stats.hp }}, zarbasi {{ who.stats.damage }}, zirhi {{ who.stats.armor }}%</span></h3>
        <div class="no-bar flex gap-2 overflow-x-auto"><button v-for="c in heroes" :key="c.id" type="button" :aria-pressed="hero === c.id" class="w-20 shrink-0 overflow-hidden pb-1.5 text-center text-[13px] leading-tight" :class="hero === c.id ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="s.choose({ hero: c.id })"><img :src="characterThumb(c)" alt="" class="size-20 object-contain" draggable="false">{{ c.name }}</button></div>
        <div v-if="kit" class="mt-2"><ul class="grid grid-cols-2 gap-2 lg:grid-cols-4"><li v-for="(k, i) in kit.skills" :key="k.name" class="slot px-3 py-2 text-[13px] leading-snug" :class="i === 3 && 'ring-1 ring-sun/50'"><b class="mb-0.5 flex items-center gap-1.5 text-[14px] leading-tight"><GIcon :i="k.id ?? (Object.keys(k.st!)[0] as IconId)" :size="19" />{{ k.name }}</b>{{ k.id ? SKILLS[k.id].text : gives(k.st!) }}</li></ul><p class="mt-1.5 text-[14px] text-soft">Asosiy xususiyati: {{ MAINS[kit.main].name.toLowerCase() }}. {{ MAINS[kit.main].text }}.</p></div>
        <div v-else-if="who && !find(s.game, 'seek')" class="mt-2 grid gap-2 sm:grid-cols-2"><p class="slot flex items-center gap-2.5 px-3 py-2 text-[14px] leading-snug"><GIcon i="skill" :size="24" class="shrink-0" /><span><b class="block text-[15px]">{{ TRAITS[traitOf(who)].name }}</b>{{ TRAITS[traitOf(who)].text }}</span></p><p class="slot flex items-center gap-2.5 px-3 py-2 text-[14px] leading-snug"><GIcon :i="skillOf(who)" :size="24" class="shrink-0" /><span><b class="block text-[15px]">{{ SKILLS[skillOf(who)].name }}</b>{{ SKILLS[skillOf(who)].text }}</span></p></div></section>
      <section v-if="lanes"><h3 class="mb-2 text-xl">Jang uzunligi</h3><div class="grid grid-cols-2 gap-2" role="group" aria-label="Jang uzunligi"><button v-for="(t, id) in TEMPOS" :key="id" type="button" :aria-pressed="(lanes.p.pace ?? 'fast') === id" class="px-3.5 py-2.5 text-left text-[14px] leading-snug" :class="(lanes.p.pace ?? 'fast') === id ? 'slot-on' : 'slot hover:bg-well-2'" @click="lanes!.p.pace = id"><b class="block text-[17px]">{{ t.name }}</b>{{ t.text }}</button></div></section>
      <section v-if="needsHero(s.game, s.choice.mode)"><h3 class="mb-2 text-xl">Boshqaruv</h3><ControlPick /></section>
    </div>
    <div class="sticky -bottom-6 -mx-5 -mb-6 mt-4 bg-gradient-to-t from-glass from-70% to-transparent px-5 pt-5 pb-5 short:mt-2 short:pt-3 short:pb-3"><UiButton kind="play" big class="w-full" :icon="Play" @click="s.play()">Boshlash</UiButton></div>
  </UiModal>
</template>
