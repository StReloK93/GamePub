<script setup lang="ts">
/** Rejim va qiyinlik tanlovi: yakka o‘yinda ham, xonada ham shu. */
import { computed } from 'vue'
import GIcon, { type IconId } from './GIcon.vue'
import { DIFFS, modesOf, type ModeId } from '../domain/launch'
import { useStudio } from '../stores/studio'
const p = defineProps<{ friends?: boolean }>(), s = useStudio()
const ICON: Record<ModeId, IconId> = { towers: 'castle', hero: 'sword', both: 'swords', hide: 'eye', seek: 'hero', one: 'flag' }
// Do‘stlar bilan har kimning o‘z qahramoni bor, faqat minora quriladigan rejim ularga to‘g‘ri kelmaydi
const modes = computed(() => modesOf(s.game).filter(m => !p.friends || m.id !== 'towers'))
</script>
<template>
  <section v-if="modes.length > 1"><h3 class="mb-2 text-xl">Qanday o‘ynaysiz?</h3>
    <div class="grid gap-2 sm:grid-cols-3" :class="modes.length === 2 && 'sm:grid-cols-2!'"><button v-for="m in modes" :key="m.id" type="button" :aria-pressed="s.choice.mode === m.id" class="flex items-center gap-3 px-3.5 py-2.5 text-left sm:py-3 sm:flex-col sm:items-start sm:gap-2 short:flex-row short:items-center short:py-2" :class="s.choice.mode === m.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="s.choose({ mode: m.id })"><GIcon :i="ICON[m.id]" :size="30" /><span><b class="display block text-[19px] leading-tight">{{ m.name }}</b><span class="mt-0.5 block text-[14px] leading-snug" :class="s.choice.mode !== m.id && 'text-soft'">{{ m.text }}</span></span></button></div>
  </section>
  <section><h3 class="mb-2 text-xl">Qiyinligi</h3>
    <div class="grid grid-cols-4 gap-1.5 sm:gap-2"><button v-for="(d, i) in DIFFS" :key="d.name" type="button" :aria-pressed="s.choice.diff === i" class="px-1 py-2.5 text-center" :class="s.choice.diff === i ? 'slot-on' : 'slot hover:bg-well-2'" @click="s.choose({ diff: i })"><b class="display block text-[16px] leading-tight sm:text-[18px]">{{ d.name }}</b><span class="block text-[13px] max-sm:hidden" :class="s.choice.diff !== i && 'text-soft'">{{ d.text }}</span>
      <span v-if="!friends" class="mt-1.5 flex justify-center gap-0.5" role="img" :aria-label="`${s.best(s.game.id, s.choice.mode, i)?.stars ?? 0} yulduz`"><GIcon v-for="k in 3" :key="k" i="star" :size="16" :class="k > (s.best(s.game.id, s.choice.mode, i)?.stars ?? 0) && 'brightness-0 opacity-30'" /></span></button></div>
  </section>
</template>
