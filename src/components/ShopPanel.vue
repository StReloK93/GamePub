<script setup lang="ts">
/** O‘yin ichidagi do‘kon: sumka, buyumlar bosqichma-bosqich, nimadan yasalishi va qancha qo‘shimcha to‘lash kerakligi. */
import { ArrowUp, Check, Target, X } from '@lucide/vue'
import { computed, ref } from 'vue'
import { advise, BAG, canBuy, fullPrice, ISTATS, POTION, POTIONS, quote, sellPrice, STAT_IDS, statText, tier, total, type ItemDef, type IStat } from '../domain/items'
import type { CharacterDef } from '../domain/types'
import { itemPicture } from '../engine/pictures'
import GIcon from './GIcon.vue'
import UiButton from './UiButton.vue'
const p = defineProps<{ lib: Map<string, ItemDef>; bag: string[]; gold: number; potions: number; hero: CharacterDef; goal: string }>()
const emit = defineEmits<{ buy: [id: string]; drop: [i: number]; potion: []; goal: [id: string]; close: [] }>()
const tip = computed(() => advise(p.lib, p.bag, p.gold, p.hero, p.goal)), T = (id: string) => tier(p.lib, id)
const sel = ref(tip.value.buy || tip.value.goal || [...p.lib.keys()][0]), mine = ref(-1), tab = ref(Math.min(2, T(sel.value)))
const TABS = ['Oddiy', 'Birlashgan', 'Eng kuchli'], list = computed(() => [...p.lib.values()].filter(i => Math.min(2, T(i.id)) === tab.value))
const d = computed(() => p.lib.get(sel.value)), q = computed(() => quote(p.lib, p.bag, sel.value)), no = computed(() => canBuy(p.lib, p.bag, sel.value, p.gold))
const stats = (i?: ItemDef) => Object.entries(i?.stats ?? {}) as [IStat, number][], into = computed(() => [...p.lib.values()].filter(i => i.from.includes(sel.value)))
/** Qismlarning qaysilari sumkada bor: bir xil ikki qism kerak bo‘lsa ikkalasi sanaladi. */
const parts = computed(() => { const left = [...p.bag]; return (d.value?.from ?? []).map(id => { const k = left.indexOf(id); if (k >= 0) left.splice(k, 1); return { id, have: k >= 0 } }) })
const sum = computed(() => { const t = total(p.lib, p.bag); return STAT_IDS.filter(k => t[k]).map(k => `${ISTATS[k].name} +${t[k]}${ISTATS[k].unit}`) })
function look(id: string) { sel.value = id; mine.value = -1; tab.value = Math.min(2, T(id)) }
function own(i: number) { if (!p.bag[i]) return; sel.value = p.bag[i]; mine.value = mine.value === i ? -1 : i }
function sell() { emit('drop', mine.value); mine.value = -1 }
</script>
<template>
  <div class="absolute inset-0 z-10 flex items-end justify-center bg-edge/60 sm:items-center sm:p-6 short:items-stretch short:p-2" @pointerdown.self="emit('close')">
    <section role="dialog" aria-label="Do‘kon" class="panel tus flex max-h-[88dvh] w-full flex-col overflow-hidden max-sm:rounded-b-none sm:max-w-3xl short:max-h-full short:max-w-none">
      <header class="flex items-center gap-3 px-4 pt-3 pb-2 short:pt-2"><h2 class="text-[25px] leading-none short:text-[20px]">Do‘kon</h2><b class="display ml-auto flex items-center gap-1.5 text-[22px] leading-none tabular-nums"><GIcon i="coin" :size="24" label="Oltin" />{{ gold }}</b><UiButton small :icon="X" label="Yopish (B)" @click="emit('close')" /></header>
      <div class="flex min-h-0 flex-1 flex-col gap-3 px-4 pb-4 sm:flex-row short:flex-row short:pb-2">
        <div class="flex min-h-0 flex-1 flex-col gap-2.5">
          <div class="flex gap-1.5" role="group" aria-label="Sumkangiz"><button v-for="i in BAG" :key="i" type="button" class="relative aspect-square min-w-0 flex-1 sm:max-w-15 short:max-w-12" :class="mine === i - 1 ? 'slot-on' : 'slot'" :disabled="!bag[i - 1]" :aria-label="lib.get(bag[i - 1])?.name ?? 'Bo‘sh joy'" @click="own(i - 1)"><img v-if="bag[i - 1]" :src="itemPicture(lib.get(bag[i - 1])?.icon ?? '')" alt="" class="size-full object-contain p-1"></button>
            <button type="button" class="slot relative grid aspect-square min-w-0 flex-1 place-items-center sm:max-w-15 short:max-w-12 hover:bg-well-2" :class="(gold < POTION.price || potions >= POTIONS) && 'opacity-55'" :aria-label="`Shifo shishasi, ${POTION.price} oltin, sizda ${potions} ta`" title="Shifo shishasi: jonning 40 foizini qaytaradi" @click="emit('potion')"><img :src="itemPicture('shisha')" alt="" class="size-full object-contain p-1 pb-3"><b class="absolute top-0.5 right-1.5 text-[13px] outlined">{{ potions }}</b><span class="absolute bottom-0.5 flex items-center gap-0.5 text-[12px] leading-none font-semibold tabular-nums"><GIcon i="coin" :size="12" />{{ POTION.price }}</span></button></div>
          <p v-if="sum.length" class="line-clamp-2 shrink-0 text-[13px] leading-snug text-soft short:hidden">{{ sum.join(', ') }}</p>
          <div role="tablist" class="flex shrink-0 gap-1 rounded-2xl bg-edge/60 p-1"><button v-for="(t, i) in TABS" :key="t" type="button" role="tab" :aria-selected="tab === i" class="display h-10 flex-1 rounded-xl text-[15px] short:h-8 short:text-[13px]" :class="tab === i ? 'bg-pick text-ink' : 'text-soft hover:bg-well-2'" @click="tab = i">{{ t }}</button></div>
          <div class="bar grid min-h-26 grid-cols-4 content-start gap-1.5 overflow-y-auto sm:grid-cols-5 short:grid-cols-6"><button v-for="i in list" :key="i.id" type="button" class="relative px-1 pb-1.5 text-center" :class="sel === i.id && mine < 0 ? 'slot-on' : 'slot hover:bg-well-2'" :aria-label="i.name" @click="look(i.id)">
            <img :src="itemPicture(i.icon)" alt="" class="mx-auto size-13 object-contain short:size-10" :class="canBuy(lib, bag, i.id, gold) && 'opacity-55'"><span class="block truncate text-[11.5px] leading-tight">{{ i.name }}</span><span class="display flex items-center justify-center gap-0.5 text-[15px] leading-tight tabular-nums" :class="canBuy(lib, bag, i.id, gold) ? 'opacity-60' : ''"><GIcon i="coin" :size="14" />{{ quote(lib, bag, i.id).pay }}</span>
            <i v-if="i.id === tip.goal || i.id === tip.buy" class="absolute top-1.5 left-1.5 size-2.5 rounded-full bg-sun" title="Tavsiya" /><Check v-if="bag.includes(i.id)" :size="16" class="absolute top-1 right-1 text-sun" aria-label="Sizda bor" /></button></div>
        </div>
        <div v-if="d" class="flex shrink-0 flex-col gap-2 rounded-2xl bg-edge/45 p-3 sm:w-72 short:min-h-0 short:overflow-y-auto">
          <div class="flex items-center gap-3"><img :src="itemPicture(d.icon)" alt="" class="size-16 shrink-0 object-contain short:size-11"><div class="min-w-0 flex-1"><b class="display block text-[20px] leading-tight">{{ d.name }}</b><p class="text-[14.5px] leading-snug text-sun"><span v-for="[k, v] in stats(d)" :key="k" class="mr-2.5 inline-block">{{ statText(k, v) }}</span></p></div></div>
          <div v-if="parts.length" class="flex flex-wrap items-center gap-1.5 text-[14px]"><span class="text-soft">Yasaladi:</span><button v-for="(x, i) in parts" :key="i" type="button" class="flex min-h-10 items-center gap-1 py-0.5 pr-2.5 pl-1" :class="x.have ? 'slot-on' : 'slot hover:bg-well-2'" @click="look(x.id)"><img :src="itemPicture(lib.get(x.id)?.icon ?? '')" alt="" class="size-8 object-contain">{{ lib.get(x.id)?.name }}<Check v-if="x.have" :size="15" aria-label="bor" /></button></div>
          <div v-else-if="into.length" class="flex flex-wrap items-center gap-1.5 text-[14px]"><span class="text-soft">Bundan chiqadi:</span><button v-for="x in into" :key="x.id" type="button" class="slot flex min-h-10 items-center p-1 hover:bg-well-2" :aria-label="x.name" :title="x.name" @click="look(x.id)"><img :src="itemPicture(x.icon)" alt="" class="size-8 object-contain"></button></div>
          <div class="mt-auto flex gap-2 pt-1"><UiButton v-if="mine >= 0" class="flex-1" @click="sell">Sotish<GIcon i="coin" :size="20" />{{ sellPrice(lib, d.id) }}</UiButton>
            <template v-else><UiButton kind="play" class="flex-1" :icon="d.from.length ? ArrowUp : undefined" :disabled="!!no" @click="emit('buy', d.id)">{{ no === 'full' ? 'Sumka to‘la' : d.from.length && parts.every(x => x.have) ? 'Birlashtirish' : 'Olish' }}<GIcon i="coin" :size="20" />{{ q.pay }}</UiButton>
              <UiButton v-if="no && !bag.includes(d.id)" :icon="Target" :kind="goal === d.id ? 'main' : 'soft'" :label="goal === d.id ? 'Maqsaddan olish' : 'Maqsad qilish: qismlari o‘zi tavsiya qilinadi'" @click="emit('goal', goal === d.id ? '' : d.id)" /></template></div>
          <p class="text-[13px] leading-tight text-soft">{{ no === 'gold' ? `Yana ${q.pay - gold} oltin kerak${q.pay < fullPrice(lib, d.id) ? '. Bor qismlar narxdan ayirilgan' : ''}` : no === 'full' ? 'Avval bitta buyumni soting yoki birlashtiring' : q.pay < fullPrice(lib, d.id) ? 'Bor qismlar narxdan ayirilgan' : '' }}</p>
        </div>
      </div>
    </section>
  </div>
</template>
