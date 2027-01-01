<script setup lang="ts">
import { TRAITS, traitOf, type TraitId } from '../domain/traits'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { CopyCheck } from '@lucide/vue'
import UiButton from '../components/UiButton.vue'
import GIcon from '../components/GIcon.vue'
import InGame from '../components/InGame.vue'
import StudioLayout from '../components/StudioLayout.vue'
import UiColors from '../components/UiColors.vue'
import UiSlider from '../components/UiSlider.vue'
import UiTiles from '../components/UiTiles.vue'
import { BACKS, BEARDS, HAIRS, HATS, OFFHANDS, OUTFITS, RACES, randomCharacter, SWATCHES, WEAPONS } from '../domain/characters'
import { CHAR_MODELS } from '../domain/models'
import { SKILLS, skillOf, type SkillId } from '../domain/items'
import type { CharacterDef } from '../domain/types'
import { clone } from '../domain/util'
import { ANIMS, type AnimId } from '../engine/anims'
import { Preview } from '../engine/preview'
import { ST } from '../engine/style'
import { characterThumb, type CharView } from '../engine/thumbs'
import { picture } from '../engine/pictures'
import { useHistory } from '../stores/history'
import { useStudio } from '../stores/studio'

type Tab = 'body' | 'head' | 'wear' | 'arms' | 'color' | 'power'
const s = useStudio(), id = computed({ get: () => s.pick.char || s.game.characters[0].id, set: v => { s.pick.char = v } }), tab = computed({ get: () => s.pick.charTab as Tab, set: v => { s.pick.charTab = v } }), anim = ref<AnimId>('idle')
const d = computed(() => s.charMap.get(id.value) ?? s.game.characters[0]), { h, back, forth } = useHistory('char' + s.game.id, () => d.value, i => s.charMap.get(i), i => { id.value = i })
/** Tayyor modelda bosh, kiyim va rang modelning o‘zida: faqat kerakli bo‘limlar ko‘rinadi. */
const TABS = computed(() => ([{ id: 'body', name: d.value.model ? 'Ko‘rinish' : 'Tana' }, { id: 'head', name: 'Bosh' }, { id: 'wear', name: 'Kiyim' }, { id: 'arms', name: 'Qurol' }, { id: 'color', name: 'Rang' }, { id: 'power', name: 'Kuch' }] as { id: Tab; name: string }[]).filter(t => !d.value.model || !['head', 'wear', 'color'].includes(t.id)))
const model = computed({ get: () => d.value.model ?? '', set: v => { d.value.model = v || undefined } })
const models = computed(() => [...CHAR_MODELS.map(m => ({ ...m, img: picture(m.id) })), { id: '', name: 'O‘zim yasayman', img: characterThumb({ ...d.value, model: undefined }) }])
watch(TABS, t => { if (!t.some(x => x.id === tab.value)) tab.value = 'body' }, { immediate: true })
const list = computed(() => s.game.characters.map(c => ({ id: c.id, name: c.name, img: characterThumb(c), used: s.inGame.has(c.id) })))

/** Har variantni shu personajning o‘zida ko‘rsatadi. */
type Key = 'race' | 'hair' | 'beard' | 'hat' | 'outfit' | 'weapon' | 'offhand' | 'back'
const tiles = <K extends Key>(k: K, opts: { id: CharacterDef[K]; name: string }[], view: CharView) => opts.map(o => ({ ...o, img: characterThumb({ ...d.value, [k]: o.id } as CharacterDef, view) }))

let pv: Preview | undefined
const play = (a: AnimId) => { anim.value = a; pv?.play(a) }
watch(() => ST.anime, () => pv?.restyle())
onMounted(() => { pv = new Preview(); pv.character(d.value); pv.onDone = () => play('idle') })
onBeforeUnmount(() => pv?.dispose())
watch(d, v => pv?.character(v), { deep: true })

function random() { Object.assign(d.value, randomCharacter(Math.random, d.value)); play('cheer') }
function remove() {
  const used = s.usesOf(d.value.id); if (used.length) return s.say(`Bu personaj ishlatilyapti: ${used.join(', ')}`)
  if (s.game.characters.length < 2) return s.say('Kamida bitta personaj qolishi kerak')
  const L = s.game.characters
  const i = L.indexOf(d.value), was = clone(d.value); L.splice(i, 1); id.value = L[Math.max(0, i - 1)].id
  s.say(`${was.name} o‘chirildi`, { text: 'Qaytarish', run: () => { L.splice(i, 0, was); id.value = was.id } })
}
function add(from?: CharacterDef) { id.value = s.addCharacter(from && clone(from)); if (!from) random() }
/** Ko‘rinmaslik va sukut faqat uch yo‘l jangida ma’noga ega, shuning uchun bu ro‘yxatda yo‘q. */
const GOOD = Object.fromEntries(Object.entries(SKILLS).filter(([k]) => k !== 'hide' && k !== 'mute')) as Record<SkillId, (typeof SKILLS)[SkillId]>
</script>
<template>
  <StudioLayout v-model:tab="tab" v-model:name="d.name" :items="list" :current="d.id" :tabs="TABS" add-label="Yangi" title="Personajlar" :can-back="!!h.past.length" :can-forth="!!h.next.length" @back="back" @forth="forth" @select="id = $event" @add="add()" @random="random" @copy="add(d)" @remove="remove">
    <template #stage>
      <div class="absolute inset-x-0 bottom-0 p-2 lg:p-4">
        <div class="no-bar mx-auto flex w-fit max-w-full gap-1 overflow-x-auto p-1 lg:flex-wrap lg:justify-center" role="group" aria-label="Harakatlar">
          <button v-for="a in ANIMS" :key="a.id" type="button" :aria-pressed="anim === a.id" class="display h-11 shrink-0 px-3 text-[16px]" :class="anim === a.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="play(a.id)">{{ a.name }}</button>
        </div>
      </div>
    </template>
    <template v-if="tab === 'body'">
      <InGame :id="d.id" kind="char" />
      <div><h3 class="mb-2 text-xl">Tayyor model</h3><UiTiles v-model="model" big :items="models" /></div>
      <UiTiles v-if="!d.model" v-model="d.race" big :items="tiles('race', RACES, 'full')" />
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
      <p class="text-[15px] text-soft">Bu sonlar faqat “{{ s.game.name }}” kartasida ishlaydi.</p>
      <UiSlider v-model="d.stats.hp" label="Joni" :min="5" :max="500" :step="5" /><UiSlider v-model="d.stats.speed" label="Tezligi" :min=".5" :max="5" :step=".1" /><UiSlider v-model="d.stats.damage" label="Zarbasi" :min="1" :max="100" :step="1" />
      <UiSlider v-model="d.stats.armor" label="Zirhi: o‘q, to‘p va qilichdan" :max="80" :step="5" unit="%" /><UiSlider v-model="d.stats.resist" label="Himoyasi: muz va chaqmoqdan" :max="80" :step="5" unit="%" /><UiSlider v-model="d.stats.bounty" label="Yengilganda beradigan oltini" :min="0" :max="10" :step=".5" unit=" karra" />
      <div><h3 class="mb-2 text-xl">Hususiyati</h3><select :value="traitOf(d)" aria-label="Hususiyati" class="field h-12 w-full px-3 text-[16px]" @change="d.trait = ($event.target as HTMLSelectElement).value as TraitId"><option v-for="(t, i) in TRAITS" :key="i" :value="i">{{ t.name }}</option></select><p class="mt-2 text-[15px] text-soft">{{ TRAITS[traitOf(d)].text }}. Doim ishlaydi, dushman bo‘lganda ham.</p></div>
      <div><h3 class="mb-2 text-xl">Mahorati</h3><div class="grid grid-cols-2 gap-2" role="group" aria-label="Mahorati"><button v-for="(k, i) in GOOD" :key="i" type="button" :aria-pressed="skillOf(d) === i" class="flex min-h-14 items-center gap-2.5 px-3 py-2 text-left text-[15px] leading-tight" :class="skillOf(d) === i ? 'slot-on' : 'slot hover:bg-well-2'" @click="d.skill = i as SkillId"><GIcon :i="i" :size="24" />{{ k.name }}</button></div><p class="mt-2 text-[15px] text-soft">{{ SKILLS[skillOf(d)].text }}. O‘yinchi, bot qahramon va boshliq ishlatadi.</p></div>
      <label class="flex min-h-11 items-center justify-between gap-3 text-[16px]">Yo‘lidagi minoralarga hujum qiladi<input v-model="d.stats.siege" type="checkbox" class="size-6 shrink-0 accent-sun"></label>
      <UiButton class="w-full" :icon="CopyCheck" @click="s.toAll('characters', d.id)">Hamma kartaga shunday qo‘yish</UiButton>
    </template>
  </StudioLayout>
</template>
