<script setup lang="ts">
/** O‘yin ochilgach qahramon tanlash: chapda hamma qahramonlar, o‘ngda tanlangani va mahoratlari. */
import { Check, X } from '@lucide/vue'
import { computed, ref } from 'vue'
import { ISTATS, SKILLS, skillOf, type IStat } from '../domain/items'
import { kitOf, MAINS } from '../domain/kit'
import { TRAITS, traitOf } from '../domain/traits'
import type { CharacterDef } from '../domain/types'
import { characterThumb } from '../engine/thumbs'
import GIcon, { type IconId } from './GIcon.vue'
import UiButton from './UiButton.vue'
const p = defineProps<{ heroes: CharacterDef[]; first: string; lanes: boolean; /** Yashirinishda jang mahoratlari yo‘q */ seek: boolean; /** Jangga qolgan vaqt */ left: number; busy: boolean }>(), emit = defineEmits<{ pick: [id: string]; leave: [] }>()
const id = ref(p.heroes.some(c => c.id === p.first) ? p.first : p.heroes[0]?.id ?? ''), who = computed(() => p.heroes.find(c => c.id === id.value)!)
const gives = (st: Partial<Record<IStat, number>>) => 'Doim: ' + Object.entries(st).map(([k, v]) => `${ISTATS[k as IStat].name.toLowerCase()} +${v}${ISTATS[k as IStat].unit}`).join(', ')
const rows = computed(() => p.seek ? [] : p.lanes ? kitOf(who.value).skills.map(k => ({ icon: (k.id ?? Object.keys(k.st!)[0]) as IconId, name: k.name, text: k.id ? SKILLS[k.id].text : gives(k.st!) })) : [{ icon: 'skill' as IconId, ...TRAITS[traitOf(who.value)] }, { icon: skillOf(who.value) as IconId, ...SKILLS[skillOf(who.value)] }])
defineExpose({ done: () => emit('pick', id.value) })
</script>
<template>
  <div class="absolute inset-0 z-20 flex flex-col bg-table" role="dialog" aria-label="Qahramon tanlash">
    <header class="flex items-center gap-3 px-3 py-2.5 lg:px-8 lg:py-4"><h2 class="mr-auto text-[22px] leading-none lg:text-[30px]">Qahramon tanlang</h2><p v-if="left > 0" class="chip tabular-nums">{{ `Jangga ${left} s` }}</p><UiButton small :icon="X" label="Chiqish" @click="emit('leave')" /></header>
    <div class="grid min-h-0 flex-1 gap-3 px-3 pb-3 thin:grid-rows-[1fr_auto] wide:grid-cols-[1fr_minmax(300px,420px)] lg:gap-8 lg:px-8 lg:pb-8">
      <ul class="bar grid content-start gap-2 overflow-y-auto grid-cols-[repeat(auto-fill,minmax(76px,1fr))] lg:grid-cols-[repeat(auto-fill,minmax(112px,1fr))] lg:gap-3"><li v-for="c in heroes" :key="c.id"><button type="button" :aria-pressed="id === c.id" class="block w-full overflow-hidden pb-1.5 text-center text-[13px] leading-tight lg:text-[15px]" :class="id === c.id ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="id = c.id" @dblclick="emit('pick', c.id)"><img :src="characterThumb(c)" alt="" class="aspect-square w-full object-contain" draggable="false"><span class="block truncate px-1">{{ c.name }}</span></button></li></ul>
      <section v-if="who" class="bar flex min-h-0 flex-col gap-2.5 overflow-y-auto">
        <div class="flex items-center gap-3"><img :src="characterThumb(who)" alt="" class="size-16 shrink-0 object-contain lg:size-32 short:size-14"><div class="min-w-0"><h3 class="text-[22px] leading-tight lg:text-[28px]">{{ who.name }}</h3><p class="text-[14px] text-soft tabular-nums">{{ lanes ? `${MAINS[kitOf(who).main].name}. ` : '' }}{{ `Jon ${who.stats.hp}, zarba ${who.stats.damage}, zirh ${who.stats.armor}%` }}</p></div></div>
        <ul v-if="rows.length" class="grid gap-x-4 gap-y-2 thin:grid-cols-2"><li v-for="r in rows" :key="r.name" class="flex gap-2.5 text-[13px] leading-snug lg:text-[15px]"><GIcon :i="r.icon" :size="26" class="mt-0.5 shrink-0" /><span class="min-w-0"><b class="block text-[14px] leading-tight lg:text-[16px]">{{ r.name }}</b><span class="line-clamp-2 text-soft lg:line-clamp-3">{{ r.text }}</span></span></li></ul>
        <UiButton kind="play" big class="sticky bottom-0 mt-auto w-full shrink-0" :icon="Check" :disabled="busy" @click="emit('pick', id)">{{ busy ? 'Yuklanmoqda…' : 'Tanlash' }}</UiButton>
      </section>
    </div>
  </div>
</template>
