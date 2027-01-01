<script setup lang="ts">
/** Tanlangan jonzotning xususiyatlari. Faqat ko‘rsatadi, hech kimni yurgizmaydi. */
import { X } from '@lucide/vue'
import { computed } from 'vue'
import { ISTATS, SKILLS, type IStat } from '../domain/items'
import { kitOf, MAINS, MAXLV } from '../domain/kit'
import type { Sim } from '../domain/sim'
import { hitRate, moveRate, statusOf } from '../domain/status'
import StatusRow from './StatusRow.vue'
import { TRAITS } from '../domain/traits'
import { itemPicture } from '../engine/pictures'
import { assetThumb, characterThumb } from '../engine/thumbs'
import GIcon, { type IconId } from './GIcon.vue'
const p = defineProps<{ sim: Sim; id: number; me: number; /** Har yangilanishda o‘sadi */ n: number }>()
const emit = defineEmits<{ close: [] }>()
const U = computed(() => { void p.n; const S = p.sim, u = S.units.find(q => q.id === p.id); if (!u || u.dead >= 0) return null; const st = S.stat(u), h = u.kit, k = h && kitOf(u.def), side = S.players[p.me]?.side ?? 0, d = u.def.stats
  return { name: u.fort?.def?.name ?? u.def.name, pic: u.fort?.def ? assetThumb(u.fort.def) : characterThumb(u.def, 'head'), own: u.team === side, wild: u.team === 2, hp: Math.ceil(Math.max(0, u.hp)), max: Math.round(u.max), rank: h?.rank ?? 0, main: k ? MAINS[k.main].name : '', mp: h ? Math.floor(h.mp) : 0, mmax: h?.mmax ?? 0, kda: h ? `${h.kills}/${h.deaths}/${h.helps}` : '',
    rows: [['Zarba', Math.round(u.dmg)], ['Zirh', Math.round(Math.min(75, d.armor + (st.armor ?? 0))) + '%'], ['Sehrdan himoya', Math.round(Math.min(75, d.resist + (st.resist ?? 0))) + '%'], ...(u.fort ? [] : [['Yurish', moveRate(S, u)]]), ['Urish/s', hitRate(S, u)], ...(h ? [ ['Hisob', `${h.kills}/${h.deaths}/${h.helps}`]] : [])] as [string, string | number][],
    fx: statusOf(S, u, false), trait: !u.fort && !h && TRAITS[u.trait] ? TRAITS[u.trait] : null,
    skills: k ? k.skills.map((s, i) => ({ icon: (s.id ?? Object.keys(s.st!)[0]) as IconId, name: s.name, lv: h!.lv[i], of: MAXLV[i], text: s.id ? SKILLS[s.id].text : Object.entries(s.st!).map(([q, v]) => `${ISTATS[q as IStat].name} +${v}${ISTATS[q as IStat].unit}`).join(', ') })) : [], items: (u.player >= 0 ? S.players[u.player].items : []).flatMap(i => S.lib.get(i) ?? []) } })
</script>
<template>
  <section v-if="U" aria-label="Tanlangan jonzot" class="tus pointer-events-auto w-58 rounded-2xl bg-[rgb(20_28_23/.93)] p-2.5 text-[13.5px] leading-snug">
    <div class="flex items-center gap-2"><img :src="U.pic" alt="" class="size-11 shrink-0 rounded-xl bg-edge/60 object-cover"><div class="min-w-0 flex-1"><b class="block truncate text-[16px] leading-tight">{{ U.name }}</b><span :class="U.own ? 'text-[#8fd070]' : U.wild ? 'text-gold' : 'text-[#f08a74]'">{{ U.own ? 'Sherik' : U.wild ? 'Yovvoyi' : 'Raqib' }}</span><span v-if="U.rank" class="text-soft">, {{ `${U.rank}-daraja` }}</span></div><button type="button" class="slot grid size-8 shrink-0 place-items-center self-start hover:bg-well-2" aria-label="Yopish" @click="emit('close')"><X :size="16" /></button></div>
    <div class="jon mt-2 h-4"><div class="ich"><i :class="U.own ? 'bg-[#4f8f34]' : 'qon'" :style="{ width: U.hp / U.max * 100 + '%' }" /><span class="absolute inset-0 grid place-items-center text-[11.5px] leading-none font-semibold tabular-nums">{{ U.hp }} / {{ U.max }}</span></div></div>
    <div v-if="U.mmax" class="jon mt-1 h-4"><div class="ich"><i class="bg-[#2f69b0]" :style="{ width: U.mp / U.mmax * 100 + '%' }" /><span class="absolute inset-0 grid place-items-center text-[11.5px] leading-none font-semibold tabular-nums">{{ U.mp }} / {{ U.mmax }}</span></div></div>
    <dl class="mt-2 grid grid-cols-2 gap-x-3 gap-y-0.5 tabular-nums [&_dd]:font-semibold [&_dt]:text-soft [&>div]:flex [&>div]:justify-between [&>div]:gap-1"><div v-for="[k, v] in U.rows" :key="k" :class="k.length > 9 && 'col-span-2'"><dt>{{ k }}</dt><dd>{{ v }}</dd></div></dl>
    <StatusRow v-if="U.fx.length" :of="U.fx" :size="28" class="mt-2" />
    <p v-if="U.trait" class="mt-1.5"><b class="text-sun">{{ U.trait.name }}</b> {{ U.trait.text }}</p>
    <ul v-if="U.skills.length" class="mt-2 grid grid-cols-4 gap-1"><li v-for="s in U.skills" :key="s.name" class="rounded-lg bg-edge/60 py-1 text-center" :class="!s.lv && 'opacity-45'" :title="`${s.name}: ${s.text}`"><GIcon :i="s.icon" :size="22" class="mx-auto" :label="s.name" /><span class="text-[12px] leading-none tabular-nums">{{ s.lv }}/{{ s.of }}</span></li></ul>
    <ul v-if="U.items.length" class="mt-1.5 flex gap-1"><li v-for="(d, i) in U.items" :key="i" :title="d.name"><img :src="itemPicture(d.icon)" :alt="d.name" class="size-8 rounded-lg bg-edge/60 object-contain p-0.5"></li></ul>
  </section>
</template>
