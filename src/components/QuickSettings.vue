<script setup lang="ts">
/** Sozlamalar oynasida ham, o‘yin to‘xtatilganda ham bir xil ixcham ro‘yxat: aylantirmasdan hammasi ko‘rinadi. */
import { stage, type Quality } from '../engine/stage'
import { useStudio } from '../stores/studio'
import ControlPick from './ControlPick.vue'
import UiSeg from './UiSeg.vue'
import UiSlider from './UiSlider.vue'
const s = useStudio(), Q = [{ id: 'auto', name: 'Avto', text: 'Qurilmaga qarab o‘zi tanlaydi' }, { id: 'low', name: 'Tez', text: 'Eski telefonlar uchun' }, { id: 'mid', name: 'O‘rta', text: 'Tiniqroq, soyasi oddiy' }, { id: 'high', name: 'Tiniq', text: 'Kompyuter uchun, haqiqiy soyalar' }] as const
const SW = [{ id: 'anime', name: 'Anime', text: 'Jiddiy anime ko‘rinishi. O‘chirilsa, realistik ko‘rinish qaytadi' }, { id: 'rings', name: 'Halqalar', text: 'Oyoq ostidagi jamoa halqasi: bizniki ko‘k, dushman qizil' }, { id: 'bars', name: 'Jon chizig‘i', text: 'Jangchi va minoralar ustida' }, { id: 'mini', name: 'Kichik xarita', text: 'Burchakdagi xarita' }, { id: 'fps', name: 'FPS', text: 'Sekundiga kadrlar soni' }] as const
const SW2 = matchMedia('(any-pointer: fine)').matches && innerWidth >= 1024 ? [...SW, { id: 'lock', name: 'Sichqoncha ichida', text: 'Jangda sichqoncha o‘yindan chiqib ketmaydi, Esc bosilsa bo‘shaydi' }] as const : SW
const on = (id: typeof SW[number]['id'] | 'lock') => id === 'fps' ? !!s.data.settings.fps : s.data.settings[id] !== false
const quality = (q: Quality) => { s.data.settings.quality = q; stage.setQuality(q) }
</script>
<template>
  <div class="space-y-2">
    <ControlPick />
    <UiSeg label="Grafika" :of="Q" :model-value="s.data.settings.quality" @update:model-value="quality" />
    <div class="flex items-center gap-3"><span class="w-22 shrink-0 text-[15px] leading-tight text-soft">Ko‘rinish</span><div class="flex flex-1 flex-wrap gap-1.5"><button v-for="w in SW2" :key="w.id" type="button" :title="w.text" :aria-pressed="on(w.id)" class="h-8.5 rounded-full px-3 text-[14px] font-medium" :class="on(w.id) ? 'bg-pick text-ink' : 'bg-edge/50 text-soft hover:text-pale'" @click="s.data.settings[w.id] = !on(w.id)">{{ w.name }}</button></div></div>
    <div class="grid grid-cols-2 gap-x-5"><UiSlider v-model="s.data.settings.sound" label="Tovushlar" /><UiSlider v-model="s.data.settings.music" label="Musiqa" /></div>
  </div>
</template>
