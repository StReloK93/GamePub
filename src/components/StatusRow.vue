<script setup lang="ts">
/** Holat qatori: ishlab turgan kuchlar va passiv xususiyatlar. Vaqti borida soniya sanaladi, qizil hoshiyalisi yomon ta’sir. */
import type { Status } from '../domain/status'
import { itemPicture } from '../engine/pictures'
import GIcon, { type IconId } from './GIcon.vue'
defineProps<{ of: Status[]; size?: number }>()
const pie = (k: number) => ({ background: `conic-gradient(rgb(12 17 14 / .78) ${Math.min(1, k) * 360}deg, transparent 0)` })
</script>
<template>
  <ul class="flex flex-wrap gap-1" aria-label="Ishlab turgan kuchlar"><li v-for="q in of" :key="q.id" class="relative grid shrink-0 place-items-center overflow-hidden rounded-lg bg-[rgb(20_28_23/.9)]" :class="q.bad ? 'text-[#ff9a84] ring-1 ring-[#e0523c]' : q.t ? 'text-sun ring-1 ring-sun/80' : 'text-pale'" :style="{ width: (size ?? 30) + 'px', height: (size ?? 30) + 'px' }" :title="`${q.name}: ${q.text}`" role="img" :aria-label="q.t ? `${q.name}, ${Math.ceil(q.t)} s` : q.name">
    <img v-if="q.pic" :src="itemPicture(q.pic)" alt="" class="size-[88%] object-contain"><GIcon v-else :i="(q.icon as IconId)" :size="Math.round((size ?? 30) * .58)" class="text-current!" :class="q.t && '-translate-y-0.75'" />
    <i v-if="q.cd > 0" class="absolute inset-0 grid place-items-center text-[13px] font-semibold text-white not-italic tabular-nums" :style="pie(q.cd / q.all)">{{ Math.ceil(q.cd) }}</i><b v-else-if="q.t" class="absolute bottom-0 text-[11px] leading-none text-white tabular-nums">{{ q.t < 1 ? q.t.toFixed(1) : Math.ceil(q.t) }}</b></li></ul>
</template>
