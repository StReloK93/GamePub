<script setup lang="ts">
/** Uch yo‘l jadvali: jang paytida Tab bilan, jang tugaganda natija oynasida. */
import { computed } from 'vue'
import type { Sim } from '../domain/sim'
import { itemPicture } from '../engine/pictures'
import { characterThumb } from '../engine/thumbs'
const p = defineProps<{ sim: Sim; me: number; n: number }>()
const teams = computed(() => { void p.n; const S = p.sim, side = S.players[p.me]?.side ?? 0; return ([side, 1 - side] as const).map(t => { const c = S.lanes?.cores[t], L = S.units.filter(u => u.kit && u.team === t); return { t, own: t === side, hp: c ? Math.ceil(Math.max(0, c.hp) / c.max * 100) : 0, forts: S.lanes?.forts.filter(f => f.team === t && f.dead < 0 && f.fort!.rax === undefined && f.fort!.tier < 5).length ?? 0, kills: S.score[t], L: L.map(u => ({ id: u.id, me: u.player === p.me, pic: characterThumb(u.def, u.kit ? 'face' : 'head'), name: u.player >= 0 && S.players[u.player].name || u.def.name, h: u.kit!, dead: u.dead >= 0 && !S.result, items: (S.players[u.player]?.items ?? []).flatMap(i => S.lib.get(i) ?? []) })) } }) })
const top = computed(() => Math.max(1, ...teams.value.flatMap(t => t.L.map(r => r.h.dealt))))
</script>
<template>
  <div class="grid gap-4 sm:grid-cols-2"><section v-for="t in teams" :key="t.t"><h3 class="mb-1.5 flex items-baseline gap-2 text-[16px]"><b :class="t.own ? 'text-[#8fd070]' : 'text-[#f08a74]'">{{ t.own ? 'Jamoangiz' : 'Raqib' }}</b><b class="text-[22px] leading-none tabular-nums">{{ t.kills }}</b><span class="ml-auto text-[13px] font-normal text-soft tabular-nums">{{ `Kristall ${t.hp}%, minora ${t.forts}` }}</span></h3>
    <table class="w-full text-left text-[14px] tabular-nums"><thead class="text-[12px] text-soft"><tr><th class="pb-1 font-normal">Qahramon</th><th class="w-18 text-center font-normal" title="Yenggan / yiqilgan / yordam">Y / O‘ / Yo</th><th class="w-10 text-center font-normal" title="Oxirgi zarbalar">Askar</th><th class="w-14 text-right font-normal" title="Raqib qahramonlarga bergan zarari">Zarar</th></tr></thead>
      <tbody><tr v-for="r in t.L" :key="r.id" :class="[r.me && 'text-sun', r.dead && 'opacity-50']"><td class="py-0.75"><div class="flex items-center gap-2"><span class="relative shrink-0"><img :src="r.pic" alt="" class="size-9 rounded-lg bg-edge/50 object-cover"><b class="absolute -right-1 -bottom-1 min-w-4.5 rounded-full bg-edge px-1 text-center text-[11px] leading-4.5">{{ r.h.rank }}</b></span><span class="min-w-0"><span class="block max-w-28 truncate leading-tight">{{ r.name }}</span><span v-if="r.items.length" class="flex gap-0.5"><img v-for="(d, i) in r.items" :key="i" :src="itemPicture(d.icon)" :alt="d.name" :title="d.name" class="size-4.5 object-contain"></span></span></div></td>
        <td class="text-center whitespace-nowrap">{{ r.h.kills }} / {{ r.h.deaths }} / {{ r.h.helps }}</td><td class="text-center">{{ r.h.hits }}</td><td class="text-right">{{ Math.round(r.h.dealt) }}<i class="mt-0.5 ml-auto block h-1 rounded-full" :class="t.own ? 'bg-[#74c044]' : 'bg-[#d8402f]'" :style="{ width: r.h.dealt / top * 100 + '%' }" /></td></tr></tbody></table></section></div>
</template>
