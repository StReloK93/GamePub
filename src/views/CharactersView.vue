<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import StudioLayout from '../components/StudioLayout.vue'
import UiColors from '../components/UiColors.vue'
import UiSlider from '../components/UiSlider.vue'
import UiTiles from '../components/UiTiles.vue'
import { BACKS, BEARDS, HAIRS, HATS, OFFHANDS, OUTFITS, RACES, randomCharacter, SWATCHES, WEAPONS } from '../domain/characters'
import type { CharacterDef } from '../domain/types'
import { clone } from '../domain/util'
import { ANIMS, type AnimId } from '../engine/anims'
import { Preview } from '../engine/preview'
import { characterThumb, type CharView } from '../engine/thumbs'
import { useStudio } from '../stores/studio'

type Tab = 'body' | 'head' | 'wear' | 'arms' | 'color' | 'power'
const s = useStudio(), id = ref(s.data.characters[0].id), tab = ref<Tab>('body'), anim = ref<AnimId>('idle')
const d = computed(() => s.charMap.get(id.value) ?? s.data.characters[0])
const TABS: { id: Tab; name: string }[] = [{ id: 'body', name: 'Tana' }, { id: 'head', name: 'Bosh' }, { id: 'wear', name: 'Kiyim' }, { id: 'arms', name: 'Qurol' }, { id: 'color', name: 'Rang' }, { id: 'power', name: 'Kuch' }]
const list = computed(() => s.data.characters.map(c => ({ id: c.id, name: c.name, img: characterThumb(c) })))

/** Har variantni shu personajning o‘zida ko‘rsatadi. */
type Key = 'race' | 'hair' | 'beard' | 'hat' | 'outfit' | 'weapon' | 'offhand' | 'back'
const tiles = <K extends Key>(k: K, opts: { id: CharacterDef[K]; name: string }[], view: CharView) => opts.map(o => ({ ...o, img: characterThumb({ ...d.value, [k]: o.id } as CharacterDef, view) }))

let pv: Preview | undefined
const play = (a: AnimId) => { anim.value = a; pv?.play(a) }
onMounted(() => { pv = new Preview(); pv.character(d.value); pv.onDone = () => play('idle') })
onBeforeUnmount(() => pv?.dispose())
watch(d, v => pv?.character(v), { deep: true })

function random() { Object.assign(d.value, randomCharacter(Math.random, d.value)); play('cheer') }
function remove() {
  const used = s.usesOf(d.value.id); if (used.length) return s.say(`Bu personaj ishlatilyapti: ${used.join(', ')}`)
  if (s.data.characters.length < 2) return s.say('Kamida bitta personaj qolishi kerak')
  const i = s.data.characters.indexOf(d.value); s.data.characters.splice(i, 1); id.value = s.data.characters[Math.max(0, i - 1)].id
}
function add(from?: CharacterDef) { id.value = s.addCharacter(from && clone(from)); if (!from) random() }
</script>
<template>
  <StudioLayout v-model:tab="tab" v-model:name="d.name" :items="list" :current="d.id" :tabs="TABS" add-label="Yangi" @select="id = $event" @add="add()" @random="random" @copy="add(d)" @remove="remove">
    <template #stage>
      <div class="absolute inset-x-0 bottom-0 p-2 lg:p-4">
        <div class="no-bar mx-auto flex w-fit max-w-full gap-1 overflow-x-auto p-1 lg:flex-wrap lg:justify-center" role="group" aria-label="Harakatlar">
          <button v-for="a in ANIMS" :key="a.id" type="button" :aria-pressed="anim === a.id" class="display h-11 shrink-0 px-3 text-[16px]" :class="anim === a.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="play(a.id)">{{ a.name }}</button>
        </div>
      </div>
    </template>
    <template v-if="tab === 'body'">
      <UiTiles v-model="d.race" big :items="tiles('race', RACES, 'full')" />
      <UiSlider v-model="d.body.height" label="Bo‘yi" :min=".7" :max="1.3" /><UiSlider v-model="d.body.width" label="Kengligi" :min=".75" :max="1.45" /><UiSlider v-model="d.body.head" label="Boshi" :min=".8" :max="1.35" />
    </template>
    <template v-else-if="tab === 'head'">
      <div><h3 class="mb-2 text-xl">Bosh kiyim</h3><UiTiles v-model="d.hat" :items="tiles('hat', HATS, 'head')" /></div>
      <div v-if="d.race !== 'robot'"><h3 class="mb-2 text-xl">Soch</h3><UiTiles v-model="d.hair" :items="tiles('hair', HAIRS, 'head')" /></div>
      <div v-if="!['robot', 'skeleton', 'cat', 'rabbit', 'bear'].includes(d.race)"><h3 class="mb-2 text-xl">Soqol</h3><UiTiles v-model="d.beard" :items="tiles('beard', BEARDS, 'head')" /></div>
    </template>
    <template v-else-if="tab === 'wear'">
      <div><h3 class="mb-2 text-xl">Kiyim</h3><UiTiles v-model="d.outfit" big :items="tiles('outfit', OUTFITS, 'full')" /></div>
      <div><h3 class="mb-2 text-xl">Orqasida</h3><UiTiles v-model="d.back" big :items="tiles('back', BACKS, 'full')" /></div>
    </template>
    <template v-else-if="tab === 'arms'">
      <div><h3 class="mb-2 text-xl">O‘ng qo‘lda</h3><UiTiles v-model="d.weapon" :items="tiles('weapon', WEAPONS, 'full')" /></div>
      <div><h3 class="mb-2 text-xl">Chap qo‘lda</h3><UiTiles v-model="d.offhand" :items="tiles('offhand', OFFHANDS, 'full')" /></div>
    </template>
    <template v-else-if="tab === 'color'">
      <UiColors v-model="d.colors.main" label="Asosiy kiyim" :swatches="SWATCHES.cloth" /><UiColors v-model="d.colors.second" label="Kamar va bezak" :swatches="SWATCHES.cloth" /><UiColors v-model="d.colors.pants" label="Shim" :swatches="SWATCHES.cloth" />
      <UiColors v-model="d.colors.skin" label="Teri" :swatches="SWATCHES.skin" /><UiColors v-model="d.colors.hair" label="Soch" :swatches="SWATCHES.hair" /><UiColors v-model="d.colors.metal" label="Metall" :swatches="SWATCHES.metal" />
    </template>
    <template v-else>
      <p class="text-[15px] text-soft">Bu sonlar personaj o‘yinda qahramon yoki dushman bo‘lganda ishlaydi.</p>
      <UiSlider v-model="d.stats.hp" label="Joni" :min="5" :max="500" :step="5" /><UiSlider v-model="d.stats.speed" label="Tezligi" :min=".5" :max="5" :step=".1" /><UiSlider v-model="d.stats.damage" label="Zarbasi" :min="1" :max="100" :step="1" />
    </template>
  </StudioLayout>
</template>
