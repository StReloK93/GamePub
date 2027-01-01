<script setup lang="ts">
import { useStudio } from '../stores/studio'
/** Ko‘rinish tugmalari: Sozlamalarda ham, o‘yin to‘xtatilganda ham bir xil. Hammasi boshida yoqilgan. */
const s = useStudio(), L = [{ id: 'anime', name: 'Jiddiy anime ko‘rinishi', text: 'O‘chirilsa, realistik ko‘rinish qaytadi' }, { id: 'rings', name: 'Jamoa halqalari', text: 'Bizniki ko‘k, dushman qizil' }, { id: 'bars', name: 'Jon chiziqlari', text: 'Jangchi va minoralar ustida' }] as const
</script>
<template>
  <label v-for="l in L" :key="l.id" class="flex min-h-13 cursor-pointer items-center justify-between gap-3"><span><span class="block leading-tight">{{ l.name }}</span><span class="block text-[14px] leading-tight text-soft">{{ l.text }}</span></span><input :checked="s.data.settings[l.id] !== false" type="checkbox" class="size-6 shrink-0 accent-sun" @change="s.data.settings[l.id] = ($event.target as HTMLInputElement).checked"></label>
</template>
