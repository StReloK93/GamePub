<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CopyCheck, RotateCcw } from '@lucide/vue'
import UiButton from '../components/UiButton.vue'
import InGame from '../components/InGame.vue'
import StudioLayout from '../components/StudioLayout.vue'
import UiColors from '../components/UiColors.vue'
import UiModal from '../components/UiModal.vue'
import UiSlider from '../components/UiSlider.vue'
import UiTiles from '../components/UiTiles.vue'
import { ATTACKS, dressed, isMagic, KINDS, lookOf, newAsset, randomAsset, STATES } from '../domain/assets'
import { ASSET_MODELS } from '../domain/models'
import { find } from '../domain/blocks'
import type { AssetDef, AssetKind, Look, StateId } from '../domain/types'
import { Preview } from '../engine/preview'
import { ST } from '../engine/style'
import { assetThumb } from '../engine/thumbs'
import { picture } from '../engine/pictures'
import { clone } from '../domain/util'
import { useHistory } from '../stores/history'
import { useStudio } from '../stores/studio'

type Tab = 'shape' | 'color' | 'state' | 'power'
const s = useStudio(), id = computed({ get: () => s.pick.asset || s.game.assets[0].id, set: v => { s.pick.asset = v } }), tab = computed({ get: () => s.pick.assetTab as Tab, set: v => { s.pick.assetTab = v } }), adding = ref(false)
const d = computed(() => s.assetMap.get(id.value) ?? s.game.assets[0]), k = computed(() => KINDS[d.value.kind]), { h, back, forth } = useHistory('asset' + s.game.id, () => d.value, i => s.assetMap.get(i), i => { id.value = i })
const tabs = computed(() => [{ id: 'shape' as Tab, name: 'Shakl' }, ...(d.value.model ? [] : [{ id: 'color' as Tab, name: 'Rang' }]), ...(states.value.length ? [{ id: 'state' as Tab, name: 'Holatlar' }] : []), ...(d.value.tower || d.value.kind === 'castle' || d.value.kind === 'fence' ? [{ id: 'power' as Tab, name: 'Kuch' }] : [])])
/** Bino har holatda qanday ko‘rinadi: o‘zgartirilmagan holat odatdagidek qoladi. */
const states = computed(() => d.value.kind === 'tower' ? STATES : d.value.kind === 'castle' ? STATES.filter(x => x.id === 'hurt' || x.id === 'dead') : []), st = ref<StateId>('l2'), look = computed(() => lookOf(d.value, st.value)), setLook = (v: Partial<Look>) => { d.value.states = { ...d.value.states, [st.value]: { ...look.value, ...v } } }, field = <K extends keyof Look>(k: K, off: Look[K]) => computed({ get: () => look.value[k] ?? off, set: v => setLook({ [k]: v }) })
const lModel = computed({ get: () => look.value.model ?? '', set: v => setLook({ model: v || undefined }) }), lSize = field('size', 1), lTone = field('tone', 1), lSmoke = field('smoke', false)
const lModels = computed(() => [{ id: '', name: 'O‘zgarmaydi', img: assetThumb(d.value) }, ...[...ASSET_MODELS[d.value.kind], ...ASSET_MODELS.ruin, ...(d.value.kind === 'castle' ? [{ id: 'qasr-xaroba', name: 'Xaroba qal’a' }] : [])].filter((m, i, l) => m.id !== d.value.model && l.findIndex(x => x.id === m.id) === i).map(m => ({ ...m, img: picture(m.id) }))])
watch(states, l => { if (l.length && !l.some(x => x.id === st.value)) st.value = l[0].id }, { immediate: true })
/** Daraja: 1-darajaning o‘zi, keyingilari tower.next ichida */
const lv = ref(1), row = computed(() => lv.value === 1 ? d.value.tower! : d.value.tower!.next[lv.value - 2]), base = computed(() => find(s.game, 'base'))
watch(tabs, t => { if (!t.some(x => x.id === tab.value)) tab.value = 'shape' }, { immediate: true })
const model = computed({ get: () => d.value.model ?? '', set: v => { d.value.model = v || undefined } })
const models = computed(() => [...ASSET_MODELS[d.value.kind].map(m => ({ ...m, img: picture(m.id) })), { id: '', name: 'O‘zim yasayman', img: assetThumb({ ...d.value, model: undefined }) }])
const list = computed(() => s.game.assets.map(a => ({ id: a.id, name: a.name, img: assetThumb(a), used: s.inGame.has(a.id) })))
const forms = computed(() => k.value.forms.map((name, i) => ({ id: i, name, img: assetThumb({ ...d.value, form: i }) })))
const attacks = computed(() => ATTACKS.map(a => ({ ...a, img: d.value.tower ? assetThumb({ ...d.value, tower: { ...d.value.tower, attack: a.id } }) : '' })))
const kinds = (Object.keys(KINDS) as AssetKind[]).map(x => ({ id: x, name: KINDS[x].name, def: newAsset(x) }))
const PAL = ['#d8cdb8', '#a7aeb5', '#8f98a0', '#7c6f9c', '#a9744a', '#7a4e30', '#38424d', '#f3f1ea', '#d8402f', '#f07f2a', '#f7c331', '#5fa53a', '#2f7d4a', '#7fd6e8', '#2f6fd0', '#c94a8c']

let pv: Preview | undefined
watch(() => ST.anime, () => pv?.restyle())
onMounted(() => { pv = new Preview(); pv.asset(shown.value.d, shown.value.l) })
onBeforeUnmount(() => pv?.dispose())
const shown = computed(() => tab.value === 'state' ? { d: dressed(d.value, look.value.model), l: look.value } : { d: d.value, l: undefined }); watch(shown, v => pv?.asset(v.d, v.l), { deep: true, immediate: true })
function resetLook() { const q = { ...d.value.states }; delete q[st.value]; d.value.states = q }
const random = () => Object.assign(d.value, randomAsset(Math.random, d.value))
function remove() {
  const used = s.usesOf(d.value.id); if (used.length) return s.say(`Bu buyum ishlatilyapti: ${used.join(', ')}`)
  if (s.game.assets.length < 2) return s.say('Kamida bitta buyum qolishi kerak')
  const L = s.game.assets
  const i = L.indexOf(d.value), was = clone(d.value); L.splice(i, 1); id.value = L[Math.max(0, i - 1)].id
  s.say(`${was.name} o‘chirildi`, { text: 'Qaytarish', run: () => { L.splice(i, 0, was); id.value = was.id } })
}
function add(kind: AssetKind, from?: AssetDef) { id.value = s.addAsset(kind, from); adding.value = false; if (!from) random() }
</script>
<template>
  <StudioLayout v-model:tab="tab" v-model:name="d.name" :items="list" :current="d.id" :tabs="tabs" add-label="Yangi" title="Binolar va buyumlar" :can-back="!!h.past.length" :can-forth="!!h.next.length" @back="back" @forth="forth" @select="id = $event" @add="adding = true" @random="random" @copy="add(d.kind, d)" @remove="remove">
    <template v-if="tab === 'shape'">
      <InGame :id="d.id" :kind="d.kind" />
      <div v-if="models.length > 1"><h3 class="mb-2 text-xl">Tayyor model</h3><UiTiles v-model="model" big :items="models" /></div>
      <UiTiles v-if="!d.model" v-model="d.form" big :items="forms" />
      <UiSlider v-model="d.shape.a" :label="k.a" /><UiSlider v-model="d.shape.b" :label="k.b" /><UiSlider v-if="!d.model" v-model="d.shape.c" :label="k.c" />
    </template>
    <template v-else-if="tab === 'color'">
      <UiColors v-model="d.colors.main" :label="k.colors[0]" :swatches="PAL" /><UiColors v-model="d.colors.second" :label="k.colors[1]" :swatches="PAL" /><UiColors v-model="d.colors.accent" :label="k.colors[2]" :swatches="PAL" />
    </template>
    <template v-else-if="tab === 'state'">
      <div class="grid grid-cols-2 gap-1.5"><UiButton v-for="q in states" :key="q.id" small :on="st === q.id" @click="st = q.id">{{ q.name }}</UiButton></div>
      <p class="text-[15px] text-soft">{{ states.find(q => q.id === st)?.hint }} shunday ko‘rinadi.</p>
      <div><h3 class="mb-2 text-xl">Modeli</h3><UiTiles v-model="lModel" :items="lModels" /></div>
      <UiSlider v-model="lSize" label="Kattaligi" :min=".6" :max="1.6" /><UiSlider v-model="lTone" label="Yorug‘ligi" :min=".2" :max="1.3" />
      <label class="flex min-h-11 items-center justify-between gap-3 text-[16px]">Tutun chiqib tursin<input v-model="lSmoke" type="checkbox" class="size-6 shrink-0 accent-sun"></label>
      <UiButton v-if="d.states?.[st]" class="w-full" :icon="RotateCcw" @click="resetLook">Shu holatni asliga qaytarish</UiButton>
    </template>
    <template v-else>
      <p class="text-[15px] text-soft">Bu sonlar faqat “{{ s.game.name }}” kartasida ishlaydi.</p>
      <template v-if="d.tower">
        <UiTiles v-model="d.tower.attack" :items="attacks" />
        <p class="text-[15px] text-soft">{{ ATTACKS.find(a => a.id === d.tower!.attack)!.hint }}. {{ isMagic(d.tower.attack) ? 'Sehrli zarba, zirh uni to‘smaydi.' : 'Zirhli dushmanga kamroq zarar yetkazadi.' }}</p>
        <div class="space-y-4 rounded-2xl bg-edge/40 p-3"><div class="flex gap-1.5"><UiButton v-for="n in 3" :key="n" small class="flex-1" :on="lv === n" @click="lv = n">{{ `${n}-daraja` }}</UiButton></div>
          <UiSlider v-model="row.damage" label="Zarbasi" :min="1" :max="300" :step="1" /><UiSlider v-model="row.range" label="Uzoqligi" :min="1.5" :max="9" :step=".1" unit=" katak" /><UiSlider v-model="row.rate" label="Tezligi" :min=".2" :max="6" :step=".05" unit=" marta/s" /><UiSlider v-model="row.price" :label="lv === 1 ? 'Narxi' : 'Kuchaytirish narxi'" :min="5" :max="600" :step="5" unit=" oltin" /></div>
        <UiSlider v-if="d.tower.attack === 'cannon'" v-model="d.tower.splash" label="Portlash kengligi" :min=".5" :max="3" :step=".05" unit=" katak" /><UiSlider v-if="d.tower.attack === 'ice'" v-model="d.tower.slow" label="Sekinlashtirishi" :min="10" :max="90" :step="5" unit="%" /><UiSlider v-if="d.tower.attack === 'bolt'" v-model="d.tower.chain" label="Nechta dushmanga sakraydi" :min="1" :max="8" :step="1" unit=" ta" />
      </template>
      <template v-if="d.kind === 'castle'"><UiSlider v-if="base" v-model="base.p.hp as number" label="Bazaning joni" :min="1" :max="100" :step="1" /><p v-else class="text-[15px] text-soft">Bu kartada himoya qilinadigan baza yo‘q. Uni Qoidalar bo‘limida qo‘shasiz.</p></template>
      <template v-else><UiSlider v-model="d.hp!" label="Joni" :min="10" :max="1000" :step="10" /><UiSlider v-model="d.armor!" label="Zirhi" :max="80" :step="5" unit="%" /></template>
      <UiButton class="w-full" :icon="CopyCheck" @click="s.toAll('assets', d.id)">Hamma kartaga shunday qo‘yish</UiButton>
    </template>
  </StudioLayout>
  <UiModal v-if="adding" title="Nima yasaymiz?" wide @close="adding = false">
    <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
      <button v-for="x in kinds" :key="x.id" type="button" class="slot pb-3 text-center display text-lg hover:bg-well-2" @click="add(x.id)"><img :src="assetThumb(x.def)" alt="" class="aspect-square w-full object-contain">{{ x.name }}</button>
    </div>
  </UiModal>
</template>
