<script setup lang="ts">
/** Minora haqida bir qarashda: nima qiladi, kimga kuchli, zarbasi, uzoqligi. */
import { computed } from 'vue'
import { ATTACKS, isMagic } from '../domain/assets'
import type { AssetDef } from '../domain/types'
const p = defineProps<{ d: AssetDef }>()
const t = computed(() => p.d.tower!), hint = computed(() => ATTACKS.find(a => a.id === t.value.attack)?.hint ?? '')
</script>
<template>
  <div class="max-w-md rounded-xl bg-glass px-3.5 py-2 text-center text-[15px] leading-snug"><b>{{ d.name }}.</b> {{ hint }}. {{ isMagic(t.attack) ? 'Zirh to‘smaydi.' : 'Zirhliga kuchsizroq.' }}
    <span class="block text-soft tabular-nums">Zarbasi {{ t.damage }}, uzoqligi {{ t.range }} katak, soniyada {{ t.rate }} marta</span>
  </div>
</template>
