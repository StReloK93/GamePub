<script setup lang="ts" generic="T extends string">
/** Personaj va Buyum sahifalari uchun bitta joylashuv: ro‘yxat, sahna, sozlamalar. */
import { Copy, Dices, LayoutGrid, Plus, Redo2, Trash2, Undo2 } from '@lucide/vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import StageHost from './StageHost.vue'
import UiButton from './UiButton.vue'
import UiModal from './UiModal.vue'
const p = defineProps<{ items: { id: string; name: string; img: string; used?: boolean }[]; current: string; tabs: { id: T; name: string }[]; addLabel: string; title: string; canBack: boolean; canForth: boolean }>()
const emit = defineEmits<{ select: [id: string]; add: []; random: []; copy: []; remove: []; back: []; forth: [] }>()
const tab = defineModel<T>('tab', { required: true }), name = defineModel<string>('name', { required: true })
const body = ref<HTMLElement>(), list = ref<HTMLElement>(), all = ref(false), q = ref('')
/** Qidiruvda ‘ va ' farqi bo‘lmasin */
const plain = (t: string) => t.toLowerCase().replace(/[‘’'`ʻ]/g, '')
const found = computed(() => p.items.filter(i => plain(i.name).includes(plain(q.value.trim()))))
const show = () => nextTick(() => list.value?.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }))
watch(tab, () => { if (body.value) body.value.scrollTop = 0 }); watch(() => p.current, show)
function choose(id: string) { emit('select', id); all.value = false; q.value = '' }
const key = (e: KeyboardEvent) => { if ((e.target as HTMLElement).matches('input:not([type=range]), select') || !(e.ctrlKey || e.metaKey)) return; if (e.code === 'KeyZ') { e.preventDefault(); e.shiftKey ? emit('forth') : emit('back') } else if (e.code === 'KeyY') { e.preventDefault(); emit('forth') } }
onMounted(() => { show(); addEventListener('keydown', key) }); onBeforeUnmount(() => removeEventListener('keydown', key))
</script>
<template>
  <div class="flex h-full min-h-0 flex-col wide:flex-row">
    <nav ref="list" :aria-label="title" class="no-bar flex shrink-0 gap-2 overflow-auto border-rim board p-2 thin:border-b wide:w-54 wide:grid-cols-2 wide:auto-rows-max wide:content-start wide:border-r wide:grid wide:p-3 short:w-19 short:grid-cols-1 short:gap-1.5 short:p-1.5">
      <div class="flex shrink-0 gap-2 wide:sticky wide:-top-3 wide:z-1 wide:col-span-full wide:grid wide:grid-cols-2 wide:py-1 short:-top-1.5 short:grid-cols-1 short:gap-1.5">
        <button type="button" class="gbtn grid shrink-0 place-items-center content-center text-[14px] thin:size-17 wide:h-17 short:h-12 short:text-[12px]" @click="emit('add')"><Plus :size="24" :stroke-width="2" aria-hidden="true" />{{ addLabel }}</button>
        <button type="button" class="gbtn grid shrink-0 place-items-center content-center text-[14px] thin:size-17 wide:h-17 short:h-12 short:text-[12px]" @click="all = true"><LayoutGrid :size="22" :stroke-width="2" aria-hidden="true" />Hammasi</button>
      </div>
      <button v-for="i in items" :key="i.id" type="button" :aria-current="i.id === current" class="relative w-19 shrink-0 overflow-hidden pb-1.5 text-center text-[12px] leading-tight wide:w-auto wide:text-[13px] short:pb-1 short:text-[11px]" :class="i.id === current ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="emit('select', i.id)">
        <img v-if="i.img" :src="i.img" alt="" class="mx-auto aspect-square w-full object-contain thin:-mb-1 thin:size-15" draggable="false"><span v-else class="block aspect-square" /><span class="block truncate px-1">{{ i.name }}</span>
        <i v-if="i.used" class="absolute top-1.5 right-1.5 size-2.5 rounded-full bg-sun ring-2 ring-edge/70" title="Ochiq o‘yinda bor" />
      </button>
    </nav>
    <div class="relative min-h-0 flex-1"><StageHost class="absolute inset-0" />
      <div class="absolute top-2 left-2 flex gap-1.5 lg:top-3 lg:left-3"><UiButton small :icon="Undo2" label="Orqaga (Ctrl+Z)" :disabled="!canBack" @click="emit('back')" /><UiButton small :icon="Redo2" label="Oldinga (Ctrl+Y)" :disabled="!canForth" @click="emit('forth')" /></div>
      <slot name="stage" /></div>
    <aside class="flex h-[52%] shrink-0 flex-col border-rim board thin:border-t wide:h-auto wide:w-100 wide:border-l short:w-78">
      <div class="flex items-center gap-2 px-3 pt-3 lg:px-4 short:gap-1.5 short:pt-2">
        <input v-model="name" aria-label="Nomi" maxlength="28" class="field display h-12 min-w-0 flex-1 px-3 text-xl! short:h-10 short:text-[17px]!">
        <UiButton :icon="Dices" label="Tasodifiy yasash" @click="emit('random')" /><UiButton :icon="Copy" label="Nusxa olish" @click="emit('copy')" /><UiButton :icon="Trash2" label="O‘chirish" @click="emit('remove')" />
      </div>
      <div role="tablist" class="no-bar mx-3 mt-3 flex shrink-0 gap-1 overflow-x-auto rounded-2xl bg-edge/60 p-1 lg:mx-4 short:mt-2">
        <button v-for="t in tabs" :key="t.id" role="tab" type="button" :aria-selected="tab === t.id" class="display h-10 min-w-fit flex-1 rounded-xl px-2 text-[15px] short:h-9" :class="tab === t.id ? 'bg-pick text-ink' : 'text-soft hover:bg-well-2'" @click="tab = t.id">{{ t.name }}</button>
      </div>
      <div ref="body" class="bar min-h-0 flex-1 space-y-5 overflow-y-auto p-3 lg:p-4"><slot /></div>
    </aside>
    <UiModal v-if="all" :title="title" wide @close="all = false; q = ''">
      <input v-model="q" type="search" placeholder="Nomi bo‘yicha qidirish" aria-label="Nomi bo‘yicha qidirish" class="field mb-3 h-12 w-full px-4">
      <div class="grid grid-cols-[repeat(auto-fill,minmax(6rem,1fr))] gap-2"><button v-for="i in found" :key="i.id" type="button" :aria-current="i.id === current" class="relative pb-2 text-center text-[14px] leading-tight" :class="i.id === current ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="choose(i.id)"><img v-if="i.img" :src="i.img" alt="" class="aspect-square w-full object-contain" draggable="false"><span class="block px-1">{{ i.name }}</span><i v-if="i.used" class="absolute top-2 right-2 size-2.5 rounded-full bg-sun ring-2 ring-edge/70" /></button></div>
      <p class="mt-3 flex items-center gap-2 text-[15px] text-soft"><template v-if="found.length"><i class="size-2.5 rounded-full bg-sun" />Ochiq o‘yinda ishlatilgan</template><template v-else>Bunday nom topilmadi.</template></p>
    </UiModal>
  </div>
</template>
