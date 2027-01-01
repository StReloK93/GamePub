<script setup lang="ts">
/** O‘yin oldidan: qanday o‘ynaladi, nechtaga nechta, qanchalik qiyin. Karta "O‘ynash" bosilgandan keyin yuklanadi. */
import { Leaf, Play, Skull } from '@lucide/vue'
import { computed } from 'vue'
import { find } from '../domain/blocks'
import { CLANS, kindOf, needsHero } from '../domain/launch'
import { TEMPOS } from '../domain/kit'
import { useStudio } from '../stores/studio'
import ControlPick from './ControlPick.vue'
import ModePick from './ModePick.vue'
import UiButton from './UiButton.vue'
import UiModal from './UiModal.vue'
const s = useStudio(), lanes = computed(() => find(s.game, 'lanes'))
</script>
<template>
  <UiModal :title="s.game.name" wide @close="s.setup = false">
    <p class="-mt-2 mb-4 text-[15px] leading-snug text-soft short:hidden"><b class="font-medium text-pale">{{ kindOf(s.game) }}.</b> {{ s.game.text }}</p>
    <div class="space-y-4 short:columns-2 short:gap-5 short:space-y-2.5 short:[&>*]:break-inside-avoid">
      <section v-if="lanes" class="tanlov"><h3>Qaysi tomonda?</h3><div class="grid grid-cols-2 gap-1.5" role="group" aria-label="Qaysi tomonda?"><button v-for="(c, i) in CLANS" :key="i" type="button" :aria-pressed="s.choice.side === i" class="flex flex-col items-center justify-center" :class="s.choice.side === i ? 'slot-on' : 'slot hover:bg-well-2'" @click="s.choose({ side: i as 0 | 1 })"><component :is="i ? Skull : Leaf" :size="26" :class="s.choice.side === i ? '' : i ? 'text-[#f08a74]' : 'text-[#8fd070]'" aria-hidden="true" /><b>{{ c.name }}</b><small>{{ c.text }}</small></button></div></section>
      <ModePick />
      <section v-if="lanes" class="tanlov"><h3>Jang uzunligi</h3><div class="grid grid-cols-2 gap-1.5" role="group" aria-label="Jang uzunligi"><button v-for="(t, id) in TEMPOS" :key="id" type="button" :aria-pressed="(lanes.p.pace ?? 'fast') === id" :title="t.text" :class="(lanes.p.pace ?? 'fast') === id ? 'slot-on' : 'slot hover:bg-well-2'" @click="lanes!.p.pace = id"><b>{{ t.name }}</b><small>{{ t.text }}</small></button></div></section>
      <section v-if="needsHero(s.game, s.choice.mode)" ><ControlPick /></section>
    </div>
    <div class="sticky -bottom-6 -mx-5 -mb-6 mt-3 bg-gradient-to-t from-glass from-70% to-transparent px-5 pt-4 pb-5 short:pt-2 short:pb-3"><UiButton kind="play" big class="w-full" :icon="Play" @click="s.play()">O‘ynash</UiButton></div>
  </UiModal>
</template>
