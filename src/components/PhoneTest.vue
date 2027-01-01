<script setup lang="ts">
/** Kompyuterda telefon ko‘rinishini sinash: o‘yin telefon o‘lchamidagi ramkada, sichqoncha barmoq o‘rnida. */
import { RotateCw, X } from '@lucide/vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import UiButton from './UiButton.vue'
const W = ref(innerWidth), H = ref(innerHeight), lay = ref(true), size = () => { W.value = innerWidth; H.value = innerHeight }
const w = computed(() => lay.value ? 873 : 393), h = computed(() => lay.value ? 393 : 873), k = computed(() => Math.min((W.value - 120) / w.value, (H.value - 110) / h.value, 1.6)), src = `${location.pathname}?tel`
onMounted(() => addEventListener('resize', size)); onBeforeUnmount(() => removeEventListener('resize', size))
// Ramkadagi o‘yin o‘sha saqlangan ishlar bilan ishlaydi, shuning uchun yopilganda sahifa yangidan o‘qiladi
const close = () => location.reload()
</script>
<template>
  <div class="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-[#0b0f0d]" role="dialog" aria-label="Telefon ko‘rinishi">
    <div class="flex items-center gap-2"><b class="mr-3 text-[18px]">Telefon ko‘rinishi</b><UiButton small :icon="RotateCw" @click="lay = !lay">Aylantirish</UiButton><UiButton small :icon="X" @click="close">Yopish</UiButton></div>
    <div :style="{ width: w * k + 'px', height: h * k + 'px' }" class="overflow-hidden rounded-[26px] ring-8 ring-[#26302b]"><iframe :src="src" title="Telefon ko‘rinishi" allow="fullscreen; autoplay" class="origin-top-left border-0" :style="{ width: w + 'px', height: h + 'px', transform: `scale(${k})` }" /></div>
  </div>
</template>
