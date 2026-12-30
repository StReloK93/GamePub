<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import StudioLayout from '../components/StudioLayout.vue'
import UiColors from '../components/UiColors.vue'
import UiModal from '../components/UiModal.vue'
import UiSlider from '../components/UiSlider.vue'
import UiTiles from '../components/UiTiles.vue'
import { ATTACKS, KINDS, newAsset, randomAsset } from '../domain/assets'
import type { AssetDef, AssetKind } from '../domain/types'
import { Preview } from '../engine/preview'
import { assetThumb } from '../engine/thumbs'
import { useStudio } from '../stores/studio'

type Tab = 'shape' | 'color' | 'power'
const s = useStudio(), id = ref(s.data.assets[0].id), tab = ref<Tab>('shape'), adding = ref(false)
const d = computed(() => s.assetMap.get(id.value) ?? s.data.assets[0]), k = computed(() => KINDS[d.value.kind])
const tabs = computed(() => [{ id: 'shape' as Tab, name: 'Shakl' }, { id: 'color' as Tab, name: 'Rang' }, ...(d.value.tower ? [{ id: 'power' as Tab, name: 'Kuch' }] : [])])
watch(d, v => { if (!v.tower && tab.value === 'power') tab.value = 'shape' })
const list = computed(() => s.data.assets.map(a => ({ id: a.id, name: a.name, img: assetThumb(a) })))
const forms = computed(() => k.value.forms.map((name, i) => ({ id: i, name, img: assetThumb({ ...d.value, form: i }) })))
const attacks = computed(() => ATTACKS.map(a => ({ ...a, img: d.value.tower ? assetThumb({ ...d.value, tower: { ...d.value.tower, attack: a.id } }) : '' })))
const kinds = (Object.keys(KINDS) as AssetKind[]).map(x => ({ id: x, name: KINDS[x].name, def: newAsset(x) }))
const PAL = ['#d8cdb8', '#a7aeb5', '#8f98a0', '#7c6f9c', '#a9744a', '#7a4e30', '#38424d', '#f3f1ea', '#d8402f', '#f07f2a', '#f7c331', '#5fa53a', '#2f7d4a', '#7fd6e8', '#2f6fd0', '#c94a8c']

let pv: Preview | undefined
onMounted(() => { pv = new Preview(); pv.asset(d.value) })
onBeforeUnmount(() => pv?.dispose())
watch(d, v => pv?.asset(v), { deep: true })
const random = () => Object.assign(d.value, randomAsset(Math.random, d.value))
function remove() {
  const used = s.usesOf(d.value.id); if (used.length) return s.say(`Bu buyum ishlatilyapti: ${used.join(', ')}`)
  if (s.data.assets.length < 2) return s.say('Kamida bitta buyum qolishi kerak')
  const i = s.data.assets.indexOf(d.value); s.data.assets.splice(i, 1); id.value = s.data.assets[Math.max(0, i - 1)].id
}
function add(kind: AssetKind, from?: AssetDef) { id.value = s.addAsset(kind, from); adding.value = false; if (!from) random() }
</script>
<template>
  <StudioLayout v-model:tab="tab" v-model:name="d.name" :items="list" :current="d.id" :tabs="tabs" add-label="Yangi" @select="id = $event" @add="adding = true" @random="random" @copy="add(d.kind, d)" @remove="remove">
    <template v-if="tab === 'shape'">
      <UiTiles v-model="d.form" big :items="forms" />
      <UiSlider v-model="d.shape.a" :label="k.a" /><UiSlider v-model="d.shape.b" :label="k.b" /><UiSlider v-model="d.shape.c" :label="k.c" />
    </template>
    <template v-else-if="tab === 'color'">
      <UiColors v-model="d.colors.main" :label="k.colors[0]" :swatches="PAL" /><UiColors v-model="d.colors.second" :label="k.colors[1]" :swatches="PAL" /><UiColors v-model="d.colors.accent" :label="k.colors[2]" :swatches="PAL" />
    </template>
    <template v-else-if="d.tower">
      <UiTiles v-model="d.tower.attack" :items="attacks" />
      <p class="text-[15px] text-soft">{{ ATTACKS.find(a => a.id === d.tower!.attack)!.hint }}.</p>
      <UiSlider v-model="d.tower.damage" label="Zarbasi" :min="1" :max="100" :step="1" /><UiSlider v-model="d.tower.range" label="Uzoqligi" :min="1.5" :max="7" :step=".1" unit=" katak" /><UiSlider v-model="d.tower.rate" label="Tezligi" :min=".2" :max="5" :step=".1" unit=" marta/s" /><UiSlider v-model="d.tower.price" label="Narxi" :min="10" :max="500" :step="5" unit=" oltin" />
    </template>
  </StudioLayout>
  <UiModal v-if="adding" title="Nima yasaymiz?" wide @close="adding = false">
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <button v-for="x in kinds" :key="x.id" type="button" class="slot pb-3 text-center display text-lg hover:bg-well-2" @click="add(x.id)"><img :src="assetThumb(x.def)" alt="" class="aspect-square w-full object-contain">{{ x.name }}</button>
    </div>
  </UiModal>
</template>
