<script setup lang="ts">
/** Gap ichidagi bosiladigan joy: son, tanlov, personaj yoki buyum. */
import { ChevronDown, Minus, Plus } from '@lucide/vue'
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import type { Slot } from '../domain/blocks'
import type { BlockValue } from '../domain/types'
import { clamp } from '../domain/util'
import { assetThumb, characterThumb } from '../engine/thumbs'
import { useStudio } from '../stores/studio'
import UiButton from './UiButton.vue'
import UiModal from './UiModal.vue'
import UiSlider from './UiSlider.vue'
const p = defineProps<{ slot_: Slot; color: string }>(), m = defineModel<BlockValue>({ required: true })
const s = useStudio(), open = ref(false), btn = ref<HTMLElement>(), pop = ref<HTMLElement>(), pos = ref({ left: '0px', top: '0px' })
const k = p.slot_.kind, small = k === 'num' || k === 'one', multi = k === 'chars' || k === 'towers'
const list = computed(() => k === 'char' || k === 'chars' ? s.data.characters.map(c => ({ id: c.id, name: c.name, img: characterThumb(c) })) : s.data.assets.filter(a => a.kind === (p.slot_.kind === 'towers' ? 'tower' : p.slot_.kind === 'asset' ? p.slot_.of : '')).map(a => ({ id: a.id, name: a.name, img: assetThumb(a) })))
const chosen = computed(() => { const v = m.value; return list.value.filter(i => Array.isArray(v) ? v.includes(i.id) : v === i.id) })
const num = computed({ get: () => Number(m.value), set: v => { const q = p.slot_; if (q.kind === 'num') m.value = clamp(Math.round(v), q.min, q.max) } })
function pick(id: string) { if (!multi) { m.value = id; open.value = false; return } const v = m.value as string[]; m.value = v.includes(id) ? v.filter(x => x !== id) : [...v, id] }
const away = (e: Event) => { if (!pop.value?.contains(e.target as Node) && !btn.value?.contains(e.target as Node)) close() }
const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { close(); btn.value?.focus() } }
function close() { open.value = false; removeEventListener('pointerdown', away, true); removeEventListener('keydown', esc); removeEventListener('scroll', close, true) }
async function toggle() {
  if (open.value) return close()
  open.value = true; if (!small) return
  await nextTick(); const b = btn.value!.getBoundingClientRect(), q = pop.value!.getBoundingClientRect()
  pos.value = { left: clamp(b.left, 8, innerWidth - q.width - 8) + 'px', top: (b.bottom + q.height + 12 > innerHeight ? Math.max(8, b.top - q.height - 6) : b.bottom + 6) + 'px' }
  addEventListener('pointerdown', away, true); addEventListener('keydown', esc); addEventListener('scroll', close, true)
}
onBeforeUnmount(close)
</script>
<template>
  <button ref="btn" type="button" class="mx-0.5 inline-flex min-h-10 max-w-full items-center gap-1 leading-normal rounded-sm border border-rim bg-well px-2.5 align-middle font-semibold  hover:bg-well-2" :style="{ color }" :aria-expanded="open" @click="toggle">
    <template v-if="slot_.kind === 'num'"><span class="whitespace-pre tabular-nums">{{ m }}{{ slot_.unit }}</span></template>
    <template v-else-if="slot_.kind === 'one'">{{ slot_.options.find(o => o.id === m)?.name ?? 'tanlang' }}</template>
    <template v-else><span class="flex -space-x-2"><span v-for="c in chosen.slice(0, 5)" :key="c.id" class="size-9"><img v-if="c.img" :src="c.img" alt="" class="size-full object-contain"></span></span><span v-if="chosen.length === 1">{{ chosen[0].name }}</span><span v-else-if="chosen.length">{{ chosen.length }} xil</span><span v-else>tanlang</span></template>
    <ChevronDown :size="16" aria-hidden="true" />
  </button>
  <Teleport v-if="open && small" to="body">
    <div ref="pop" class="fixed z-60 panel p-2  ring-2 ring-rim" :style="pos">
      <div v-if="slot_.kind === 'num'" class="w-64 p-1">
        <div class="flex items-center gap-2"><UiButton :icon="Minus" label="Kamaytirish" @click="num -= slot_.step ?? 1" /><input v-model.lazy.number="num" type="number" inputmode="numeric" aria-label="Qiymat" class="h-11 min-w-0 flex-1 slot text-center text-lg font-semibold tabular-nums"><UiButton :icon="Plus" label="Ko‘paytirish" @click="num += slot_.step ?? 1" /></div>
        <UiSlider v-model="num" label="" :show="false" :min="slot_.min" :max="slot_.max" :step="slot_.step ?? 1" />
      </div>
      <div v-else-if="slot_.kind === 'one'" class="flex flex-col"><button v-for="o in slot_.options" :key="o.id" type="button" class="h-11 rounded-sm px-4 text-left" :class="m === o.id ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="m = o.id; close()">{{ o.name }}</button></div>
    </div>
  </Teleport>
  <UiModal v-if="open && !small" :title="multi ? 'Qaysilari?' : 'Qaysi biri?'" wide @close="open = false">
    <div class="grid grid-cols-3 gap-2 sm:grid-cols-5"><button v-for="i in list" :key="i.id" type="button" class="rounded-sm pb-2 text-center text-[14px]" :aria-pressed="chosen.some(c => c.id === i.id)" :class="chosen.some(c => c.id === i.id) ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="pick(i.id)"><span class="block aspect-square"><img v-if="i.img" :src="i.img" alt="" class="size-full object-contain"></span>{{ i.name }}</button></div>
    <UiButton v-if="multi" kind="main" class="mt-4 w-full" @click="open = false">Tayyor</UiButton>
  </UiModal>
</template>
