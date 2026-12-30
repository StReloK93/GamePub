<script setup lang="ts">
import type { Component } from 'vue'
/** Metall plita ko‘rinishidagi tugma. play: bronza rang, faqat bitta asosiy amal uchun. */
withDefaults(defineProps<{ icon?: Component; kind?: 'main' | 'play' | 'soft' | 'ghost' | 'danger' | 'dark'; label?: string; small?: boolean; big?: boolean; on?: boolean }>(), { kind: 'soft' })
</script>
<template>
  <button type="button" class="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap" :aria-label="label" :title="label" :aria-pressed="on || undefined"
    :class="[kind === 'ghost' && !on ? 'gbtn-ghost' : ['gbtn', on ? 'gbtn-on' : 'gbtn-' + kind], big ? 'h-16 px-8 text-[24px]' : small ? 'h-11 min-w-11 px-2.5 text-[16px]' : 'h-12 min-w-12 px-4 text-[18px]']">
    <component :is="icon" v-if="icon" :size="big ? 28 : 21" :stroke-width="2" aria-hidden="true" /><slot />
  </button>
</template>
