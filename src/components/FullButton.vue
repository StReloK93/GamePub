<script setup lang="ts">
import { Maximize, Minimize } from '@lucide/vue'
import { full, toggleFull } from '../full'
import UiButton from './UiButton.vue'
defineProps<{ small?: boolean; text?: boolean }>()
</script>
<template><UiButton :small="small" :icon="full ? Minimize : Maximize" :label="full ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran'" @click="toggleFull"><template v-if="text">{{ full ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran' }}</template></UiButton></template>
