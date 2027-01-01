<script setup lang="ts">
import { useStudio } from '../stores/studio'
/** Qahramonni yurgizish usuli: bir vaqtda faqat bittasi ishlaydi. O‘yin oldidan, Sozlamalarda va pauzada bir xil. */
const s = useStudio(), touch = matchMedia('(pointer: coarse)').matches
const L = touch ? [{ id: 'stick', name: 'Jostik', text: 'Barmoqni bosib surasiz' }, { id: 'tap', name: 'Bosib yurish', text: 'Borar joyni bosasiz' }] as const : [{ id: 'tap', name: 'Sichqoncha', text: 'Borar joyni bosasiz' }, { id: 'stick', name: 'Klaviatura', text: 'W A S D yoki strelkalar' }] as const
</script>
<template>
  <div class="grid grid-cols-2 gap-2" role="group" aria-label="Boshqaruv"><button v-for="l in L" :key="l.id" type="button" :aria-pressed="s.control === l.id" class="px-3 py-2 text-left" :class="s.control === l.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="s.data.settings.control = l.id"><b class="block text-[16px] leading-tight">{{ l.name }}</b><span class="block text-[13px] leading-snug" :class="s.control !== l.id && 'text-soft'">{{ l.text }}</span></button></div>
</template>
