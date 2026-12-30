<script setup lang="ts">
import { computed } from 'vue'
const p = withDefaults(defineProps<{ label: string; min?: number; max?: number; step?: number; unit?: string; show?: boolean }>(), { min: 0, max: 1, step: .01, unit: '', show: true })
const m = defineModel<number>({ required: true })
const at = computed(() => ((m.value - p.min) / (p.max - p.min)) * 100 + '%')
const text = computed(() => (p.max <= 2 && p.step < .1 ? Math.round(m.value * 100) + '%' : m.value + p.unit))
</script>
<template>
  <label class="block">
    <span class="flex justify-between text-[16px]"><span>{{ label }}</span><b v-if="show" class="display text-[17px] tabular-nums">{{ text }}</b></span>
    <input v-model.number="m" type="range" :min="min" :max="max" :step="step" :style="{ '--at': at }">
  </label>
</template>
