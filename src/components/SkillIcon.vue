<script setup lang="ts">
/** Mahorat belgisi: rangi kuchining turiga qarab (olov, muz, zahar…), doim ishlaydiganlari sokin yashil. */
import { computed } from 'vue'
import type { KitSkill } from '../domain/kit'
import { EL } from '../domain/spells'
import { SKILL_ICONS } from '../engine/skillIcons'
const p = withDefaults(defineProps<{ k: KitSkill; size?: number; /** Rangli kvadrat ichida, butun tugmani to‘ldiradi */ tile?: boolean }>(), { size: 24 })
const c = computed(() => p.k.spell ? EL[p.k.spell.el] : '#b9cf9e')
</script>
<template><span class="inline-grid shrink-0 place-items-center" :class="tile && 'tile'" :style="{ width: tile ? '100%' : size + 'px', height: tile ? '100%' : size + 'px', color: c, '--c': c }" aria-hidden="true"><svg viewBox="0 0 512 512" :width="size" :height="size" v-html="SKILL_ICONS[k.icon]" /></span></template>
<style scoped>
.tile { background: radial-gradient(85% 75% at 50% 32%, color-mix(in srgb, var(--c) 42%, #141c17), color-mix(in srgb, var(--c) 10%, #10170f)); }
.tile svg { filter: drop-shadow(0 1px 1px rgb(0 0 0 / .55)); }
</style>
