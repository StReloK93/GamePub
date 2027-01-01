<script setup lang="ts">
import { X } from '@lucide/vue'
import { onMounted, onUnmounted, ref } from 'vue'
import UiButton from './UiButton.vue'
defineProps<{ title: string; wide?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const box = ref<HTMLElement>(), was = document.activeElement as HTMLElement | null
const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); emit('close') } }
onMounted(() => { (matchMedia('(hover: hover)').matches && box.value?.querySelector<HTMLElement>('input[type=search]') || box.value)?.focus(); addEventListener('keydown', key, true) })
onUnmounted(() => { removeEventListener('keydown', key, true); was?.focus?.() })
</script>
<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex items-end justify-center bg-edge/70 sm:items-center sm:p-6 short:p-2" @pointerdown.self="emit('close')">
      <section ref="box" role="dialog" aria-modal="true" :aria-label="title" tabindex="-1" class="panel tus flex max-h-[90dvh] short:max-h-full w-full flex-col overflow-hidden outline-none max-sm:rounded-b-none" :class="wide ? 'sm:max-w-3xl' : 'sm:max-w-md'">
        <header class="flex items-center justify-between gap-3 pt-4 pb-2 pr-3 pl-5 short:pt-2 short:pb-1"><h2 class="text-[25px] leading-tight short:text-[19px]">{{ title }}</h2><UiButton small :icon="X" label="Yopish" @click="emit('close')" /></header>
        <div class="bar overflow-y-auto px-5 pt-1 pb-6"><slot /></div>
      </section>
    </div>
  </Teleport>
</template>
