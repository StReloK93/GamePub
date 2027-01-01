<script setup lang="ts">
import type { Component } from 'vue'
/** Yassi, yumshoq burchakli tugma. play: och yashil, faqat bitta asosiy amal uchun. */
withDefaults(defineProps<{ icon?: Component; kind?: 'main' | 'play' | 'soft' | 'ghost' | 'danger' | 'dark'; label?: string; small?: boolean; big?: boolean; on?: boolean }>(), { kind: 'soft' })
</script>
<template>
  <button type="button" class="inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap" :aria-label="label" :title="label" :aria-pressed="on || undefined"
    :class="[kind === 'ghost' && !on ? 'gbtn-ghost' : ['gbtn', on ? 'gbtn-on' : 'gbtn-' + kind], big ? 'h-15 px-9 text-[21px] short:h-12 short:px-6 short:text-[18px]' : small ? 'h-11 min-w-11 px-2.5 text-[16px] short:h-10 short:min-w-10' : 'h-12 min-w-12 px-4 text-[17px] short:h-10 short:min-w-10 short:px-3 short:text-[15px]']">
    <component :is="icon" v-if="icon" :size="big ? 28 : 21" :stroke-width="2" aria-hidden="true" /><slot />
  </button>
</template>
