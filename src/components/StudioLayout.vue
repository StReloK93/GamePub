<script setup lang="ts" generic="T extends string">
/** Personaj va Buyum sahifalari uchun bitta joylashuv: ro‘yxat, sahna, sozlamalar. */
import { Copy, Dices, Plus, Trash2 } from '@lucide/vue'
import { nextTick, ref, watch } from 'vue'
import StageHost from './StageHost.vue'
import UiButton from './UiButton.vue'
const p = defineProps<{ items: { id: string; name: string; img: string }[]; current: string; tabs: { id: T; name: string }[]; addLabel: string }>()
const emit = defineEmits<{ select: [id: string]; add: []; random: []; copy: []; remove: [] }>()
const tab = defineModel<T>('tab', { required: true }), name = defineModel<string>('name', { required: true })
const body = ref<HTMLElement>(), list = ref<HTMLElement>()
watch(tab, () => { if (body.value) body.value.scrollTop = 0 })
watch(() => p.current, () => nextTick(() => list.value?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })))
</script>
<template>
  <div class="flex h-full min-h-0 flex-col lg:flex-row">
    <nav ref="list" :aria-label="addLabel" class="no-bar flex shrink-0 gap-2 overflow-auto border-rim board p-2 max-lg:border-b lg:w-34 lg:flex-col lg:border-r lg:p-3">
      <button type="button" class="gbtn gbtn-main grid shrink-0 place-items-center content-center text-[14px] max-lg:size-17 lg:h-20" @click="emit('add')"><Plus :size="26" :stroke-width="2" aria-hidden="true" />{{ addLabel }}</button>
      <button v-for="i in items" :key="i.id" type="button" :aria-current="i.id === current" class="shrink-0 overflow-hidden text-center text-[13px] leading-tight max-lg:size-17 lg:pb-2" :class="i.id === current ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="emit('select', i.id)">
        <img v-if="i.img" :src="i.img" alt="" class="mx-auto aspect-square w-full object-contain" draggable="false"><span v-else class="block aspect-square" /><span class="line-clamp-2 px-1 max-lg:sr-only">{{ i.name }}</span>
      </button>
    </nav>
    <div class="relative min-h-0 flex-1"><StageHost class="absolute inset-0" /><slot name="stage" /></div>
    <aside class="flex h-[48%] shrink-0 flex-col border-rim board max-lg:border-t lg:h-auto lg:w-100 lg:border-l">
      <div class="flex items-center gap-2 px-3 pt-3 lg:px-4">
        <input v-model="name" aria-label="Nomi" maxlength="28" class="field display h-12 min-w-0 flex-1 px-3 text-xl!">
        <UiButton kind="main" :icon="Dices" label="Tasodifiy yasash" @click="emit('random')" /><UiButton :icon="Copy" label="Nusxa olish" @click="emit('copy')" /><UiButton :icon="Trash2" label="O‘chirish" @click="emit('remove')" />
      </div>
      <div role="tablist" class="no-bar flex shrink-0 gap-1 overflow-x-auto px-3 pt-3 lg:px-4">
        <button v-for="t in tabs" :key="t.id" role="tab" type="button" :aria-selected="tab === t.id" class="display h-11 min-w-fit flex-1 rounded-t-sm border border-b-0 border-rim px-1.5 text-[16px]" :class="tab === t.id ? 'bg-well-2 text-sun border-sun/70!' : 'bg-well text-soft hover:bg-well-2'" @click="tab = t.id">{{ t.name }}</button>
      </div>
      <div ref="body" class="bar min-h-0 flex-1 space-y-5 overflow-y-auto border-t border-rim p-3 lg:p-4"><slot /></div>
    </aside>
  </div>
</template>
