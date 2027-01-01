<script lang="ts">
import FullButton from '../components/FullButton.vue'
import { ref as keep } from 'vue'
const part = keep<'play' | 'edit'>('play')
</script>
<script setup lang="ts">
import { Copy, Gamepad2, Pencil, Play, Plus, Settings, Trash2, Users, Wrench } from '@lucide/vue'
import { computed, ref, shallowRef } from 'vue'
import GIcon from '../components/GIcon.vue'
import UiButton from '../components/UiButton.vue'
import UiModal from '../components/UiModal.vue'
import { gameFrom, TEMPLATES, type Template } from '../domain/blocks'
import { DIFFS } from '../domain/launch'
import type { Game } from '../domain/types'
import { mapThumb } from '../engine/thumbs'
import { useStudio } from '../stores/studio'
const s = useStudio(), kill = ref<Game | null>(null)
defineEmits<{ settings: [] }>()
const thumb = (g: Game, big = false) => mapThumb(g.map, new Map(g.assets.map(a => [a.id, a])), s.baseLook(g), big)
const news = computed(() => s.data.games.filter(g => !g.old)), olds = computed(() => s.data.games.filter(g => g.old)), groups = computed(() => [{ name: '', games: part.value === 'play' ? news.value.filter(g => g.id !== s.game.id) : news.value }, { name: 'Eski kartalaringiz', games: olds.value.filter(g => part.value === 'edit' || g.id !== s.game.id) }].filter(g => g.games.length))
/** Shu kartadagi eng yaxshi natija: eng qiyin yutilgan daraja. */
const best = (g: Game) => Object.entries(s.data.records ?? {}).filter(([k, r]) => k.startsWith(g.id + '/') && r.stars).map(([, r]) => r).sort((a, b) => (b.diff ?? 0) - (a.diff ?? 0) || b.stars - a.stars)[0]
const start = (g: Game) => { s.data.current = g.id; s.ask() }
// Yangi karta oynasi: har tur o‘z xaritasi rasmi bilan
const adding = ref(false), kinds = shallowRef<{ t: Template; g: Game }[]>([])
function choose() { kinds.value = kinds.value.length ? kinds.value : TEMPLATES.map(t => ({ t, g: gameFrom(t, s.data) })); adding.value = true }
</script>
<template>
  <div class="bar h-full overflow-y-auto">
    <header class="sticky top-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-rim board px-3 py-2.5 lg:px-8 short:py-1.5">
      <h1 class="mr-auto text-[22px] leading-none lg:text-[28px] short:text-[19px]">O‘yin ustaxonasi</h1>
      <div role="tablist" aria-label="Bo‘lim" class="flex gap-1 rounded-2xl bg-edge/60 p-1 max-sm:order-last max-sm:w-full">
        <button v-for="t in ([{ id: 'play', name: 'O‘ynash', icon: Gamepad2 }, { id: 'edit', name: 'Redaktor', icon: Wrench }] as const)" :key="t.id" role="tab" type="button" :aria-selected="part === t.id" class="display flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-5 text-[17px] short:h-9" :class="part === t.id ? 'bg-pick text-ink' : 'text-soft hover:bg-well-2'" @click="part = t.id"><component :is="t.icon" :size="20" aria-hidden="true" />{{ t.name }}</button>
      </div>
      <div class="flex gap-2"><UiButton v-if="part === 'play'" :icon="Users" label="Do‘stlar bilan" @click="s.online = true"><span class="max-lg:hidden">Do‘stlar bilan</span></UiButton><FullButton /><UiButton :icon="Settings" label="Sozlamalar" @click="$emit('settings')" /></div>
    </header>
    <div class="mx-auto max-w-7xl space-y-6 p-3 pb-8 lg:p-8">
      <section v-if="part === 'play'" class="slot grid overflow-hidden sm:grid-cols-[1.5fr_1fr]">
        <button type="button" class="block" :aria-label="`${s.game.name}: boshlash`" @click="start(s.game)"><span class="sahna block aspect-3/2 bg-well short:aspect-2/1 sm:h-full"><img v-if="thumb(s.game, true)" :src="thumb(s.game, true)" alt="" class="size-full object-cover"></span></button>
        <div class="flex flex-col justify-center gap-3 p-4 lg:p-8 short:gap-2 short:p-4">
          <h2 class="text-[30px] leading-none lg:text-[42px] short:text-[24px]">{{ s.game.name }}</h2><p v-if="s.game.text" class="text-[16px] leading-snug text-soft lg:text-[18px] short:text-[14px]">{{ s.game.text }}</p>
          <p v-if="best(s.game)" class="flex items-center gap-1 text-[15px]"><GIcon v-for="i in 3" :key="i" i="star" :size="22" :class="i > best(s.game)!.stars && 'brightness-0 opacity-45'" /><span class="ml-1.5 text-soft">{{ DIFFS[best(s.game)!.diff ?? 1].name }} darajada</span></p>
          <UiButton kind="play" big class="mt-1 self-start max-sm:w-full" :icon="Play" @click="start(s.game)">O‘ynash</UiButton>
        </div>
      </section>
      <p v-else class="text-[16px] text-soft">Kartani tanlang: xaritasi, binolari, personajlari va qoidalari faqat o‘sha kartada o‘zgaradi.</p>
      <section v-for="(q, qi) in groups" :key="q.name">
        <h2 v-if="q.name || part === 'play'" class="mb-3 text-[22px]">{{ q.name || 'Boshqa kartalar' }}</h2>
        <ul class="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">
          <li v-if="part === 'edit' && !qi"><button type="button" class="gbtn flex size-full min-h-40 flex-col items-center justify-center gap-1.5 text-[18px]" @click="choose"><Plus :size="38" :stroke-width="2" aria-hidden="true" />Yangi karta</button></li>
          <li v-for="g in q.games" :key="g.id" class="slot flex flex-col overflow-hidden">
            <button type="button" :data-game="g.id" class="flex flex-1 flex-col text-left hover:bg-well-2" @click="part === 'play' ? start(g) : s.edit(g.id)">
              <span class="sahna block aspect-3/2 w-full bg-well"><img v-if="thumb(g)" :src="thumb(g)" alt="" loading="lazy" class="size-full object-cover"></span>
              <span class="block flex-1 px-3 py-2.5"><b class="display block text-[18px] leading-tight">{{ g.name }}</b><span class="mt-1 text-[14px] leading-snug text-soft" :class="part === 'play' ? 'line-clamp-2' : 'block'">{{ part === 'play' ? g.text : `${g.map.w}×${g.map.h} katak` }}</span><span v-if="part === 'play' && best(g)" class="mt-1.5 flex gap-0.5"><GIcon v-for="i in 3" :key="i" i="star" :size="18" :class="i > best(g)!.stars && 'brightness-0 opacity-45'" /></span></span>
            </button>
            <div v-if="part === 'edit'" class="flex gap-1.5 px-2.5 pb-2.5"><UiButton small class="min-w-0 flex-1" :icon="Pencil" @click="s.edit(g.id)"><span class="truncate max-sm:sr-only">Tahrirlash</span></UiButton><UiButton small :icon="Copy" :label="`${g.name}: nusxa olish`" @click="s.copyGame(g)" /><UiButton small :icon="Trash2" :label="`${g.name}: o‘chirish`" @click="kill = g" /></div>
          </li>
        </ul>
      </section>
    </div>
    <UiModal v-if="adding" title="Qanday karta yasaymiz?" wide @close="adding = false">
      <div class="grid grid-cols-2 gap-2.5 sm:grid-cols-3"><button v-for="k in kinds" :key="k.t.id" type="button" class="slot flex flex-col overflow-hidden text-left hover:bg-well-2" @click="s.newGame(k.t)"><span class="sahna block aspect-3/2 w-full"><img v-if="thumb(k.g)" :src="thumb(k.g)" alt="" class="size-full object-cover"></span><span class="block px-3 py-2.5"><b class="display block text-[19px] leading-tight">{{ k.t.name }}</b><span class="mt-1 block text-[14px] leading-snug text-soft">{{ k.t.text }}</span></span></button></div>
    </UiModal>
    <UiModal v-if="kill" title="Karta o‘chirilsinmi?" @close="kill = null"><p>“{{ kill.name }}” xaritasi, binolari, personajlari va qoidalari bilan butunlay o‘chadi. Boshqa kartalarga ta’sir qilmaydi.</p><div class="mt-5 flex gap-2"><UiButton kind="danger" class="flex-1" @click="s.removeGame(kill.id); kill = null">O‘chirish</UiButton><UiButton class="flex-1" @click="kill = null">Qoldirish</UiButton></div></UiModal>
  </div>
</template>
