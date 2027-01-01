<script setup lang="ts">
import { useStudio } from '../stores/studio'
import UiSeg from './UiSeg.vue'
/** Qahramonni yurgizish usuli: bir vaqtda faqat bittasi ishlaydi. O‘yin oldidan, Sozlamalarda va pauzada bir xil. */
const s = useStudio(), touch = matchMedia('(pointer: coarse)').matches
const L = touch ? [{ id: 'stick', name: 'Jostik', text: 'Barmoqni bosib surasiz' }, { id: 'tap', name: 'Bosib yurish', text: 'Borar joyni bosasiz' }] as const : [{ id: 'tap', name: 'Sichqoncha', text: 'Borar joyni bosasiz' }, { id: 'stick', name: 'Klaviatura', text: 'W A S D yoki strelkalar' }] as const
</script>
<template><UiSeg label="Boshqaruv" :of="L" :model-value="s.control" @update:model-value="s.data.settings.control = $event" /></template>
