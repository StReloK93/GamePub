<script lang="ts">
import { ref as keep } from 'vue'
/** Bosh sahifa bo‘limi: o‘yindan qaytganda o‘z joyida turadi. */
const page = keep<'home' | 'solo' | 'edit'>('home')
</script>
<script setup lang="ts">
import { ChevronLeft, Copy, Download, Play, Plus, Power, Settings, Smartphone, Trash2, User, Users, Wrench } from '@lucide/vue'
import { computed, ref } from 'vue'
import PhoneTest from '../components/PhoneTest.vue'
import { canTel } from '../engine/device'
import { OYNA, quit } from '../engine/saqla'
import { ask, fresh, ILOVA, install, renew } from '../engine/ilova'
import FullButton from '../components/FullButton.vue'
import GIcon from '../components/GIcon.vue'
import UiButton from '../components/UiButton.vue'
import UiModal from '../components/UiModal.vue'
import manzara from '../assets/manzara.webp'
import { TEMPLATES } from '../domain/blocks'
import { kindOf } from '../domain/launch'
import type { Game } from '../domain/types'
import { LANG, LANGS, setLang } from '../lang'
import { useStudio } from '../stores/studio'
// Ro‘yxatda faqat nomi va turi: xarita "O‘ynash" bosilgandan keyin yuklanadi, shuning uchun sahifa darrov ochiladi
const s = useStudio(), kill = ref<Game | null>(null), adding = ref(false), phone = ref(false); defineEmits<{ settings: [] }>()
const groups = computed(() => [{ name: '', games: s.data.games.filter(g => !g.old).sort((a, b) => +(kindOf(b) === LANES) - +(kindOf(a) === LANES)) }, { name: 'Eski kartalaringiz', games: s.data.games.filter(g => g.old) }].filter(g => g.games.length))
const LANES: string = 'Uch yo‘l jangi', stars = (g: Game) => Math.max(0, ...Object.entries(s.data.records ?? {}).filter(([k]) => k.startsWith(g.id + '/')).map(([, r]) => r.stars))
const start = (g: Game) => { s.data.current = g.id; s.ask() }
</script>
<template>
  <div class="relative flex h-full flex-col overflow-hidden">
    <img :src="manzara" alt="" class="absolute inset-0 size-full object-cover object-[68%_center] sm:object-center transition-opacity duration-300" :class="page !== 'home' && 'opacity-20'"><div class="absolute inset-0 bg-linear-to-t from-edge via-edge/25 to-edge/45 sm:bg-linear-to-r sm:from-edge/85 sm:via-edge/25 sm:to-transparent" />
    <header class="relative flex items-center gap-2 px-3 py-3 lg:px-6 short:py-2">
      <template v-if="page !== 'home'"><UiButton small :icon="ChevronLeft" label="Bosh sahifa" @click="page = 'home'" /><h1 class="mr-auto truncate text-[22px] leading-none lg:text-[26px]">{{ page === 'solo' ? 'Yakka o‘yin' : 'Olamlar ustaxonasi' }}</h1></template><span v-else class="mr-auto" />
      <div v-if="page === 'home'" class="flex rounded-xl bg-edge/60 p-0.75" role="group" aria-label="Til"><button v-for="l in LANGS" :key="l.id" type="button" :lang="l.id" :title="l.name" :aria-label="l.name" :aria-pressed="LANG === l.id" class="h-8 w-9.5 rounded-[9px] text-[13px] font-semibold uppercase" :class="LANG === l.id ? 'bg-pick text-ink' : 'text-soft hover:text-pale'" @click="setLang(l.id)">{{ l.id }}</button></div>
      <UiButton v-if="canTel()" small :icon="Smartphone" label="Telefon ko‘rinishi" @click="phone = true" /><UiButton v-if="OYNA" small :icon="Power" label="O‘yinni yopish" @click="quit" /><FullButton v-else-if="!ILOVA" small /><UiButton small :icon="Settings" label="Sozlamalar" @click="$emit('settings')" />
    </header>

    <p v-if="fresh" class="relative mx-3 flex items-center gap-3 self-end rounded-2xl bg-glass py-1.5 pr-1.5 pl-4 text-[15px] lg:mx-6">Yangi nusxa tayyor<UiButton small @click="renew">Yangilash</UiButton></p>
    <main v-if="page === 'home'" class="relative flex min-h-0 flex-1 flex-col justify-end px-5 pb-10 sm:items-start sm:justify-center sm:px-[9vw] sm:pb-[8vh] short:pb-4">
      <h1 class="mb-7 text-[44px] leading-[.95] font-semibold text-balance lg:mb-10 lg:text-[76px] short:mb-4 short:text-[36px]">O‘yin ustaxonasi</h1>
      <nav aria-label="Bosh menyu" class="flex w-full flex-col gap-2.5 sm:w-80">
        <button type="button" class="menyu bg-sun! text-ink!" @click="page = 'solo'"><User :size="24" aria-hidden="true" />Yakka o‘yin</button>
        <button type="button" class="menyu" @click="s.online = true"><Users :size="24" aria-hidden="true" />Multiplayer</button>
        <button type="button" class="mt-1 flex h-11 items-center gap-2 self-start px-1 text-[16px] text-soft hover:text-pale" @click="page = 'edit'"><Wrench :size="18" aria-hidden="true" />Olamlar ustaxonasi</button>
        <button v-if="ask" type="button" class="flex h-11 items-center gap-2 self-start px-1 text-[16px] text-soft hover:text-pale" @click="install"><Download :size="18" aria-hidden="true" />Ilova qilib o‘rnatish</button>
      </nav>
    </main>

    <main v-else class="bar relative min-h-0 flex-1 overflow-y-auto px-3 pb-8 lg:px-6"><div class="mx-auto max-w-5xl">
      <UiButton v-if="page === 'edit'" class="mb-3" :icon="Plus" @click="adding = true">Yangi karta</UiButton>
      <section v-for="q in groups" :key="q.name" class="mb-5"><h2 v-if="q.name" class="mb-2 text-[17px] text-soft">{{ q.name }}</h2>
        <ul class="grid gap-1.5 sm:grid-cols-2 lg:gap-2"><li v-for="g in q.games" :key="g.id" class="flex items-center overflow-hidden rounded-2xl bg-[rgb(26_35_30/.9)]">
          <button type="button" :data-game="g.id" class="flex min-h-15 min-w-0 flex-1 items-center gap-3 px-4 py-2 text-left hover:bg-well-2" @click="page === 'solo' ? start(g) : s.edit(g.id)"><span class="min-w-0 flex-1"><b class="block truncate text-[18px] leading-tight">{{ g.name }}</b><span class="block truncate text-[14px] leading-snug text-soft">{{ kindOf(g) }}</span></span>
            <template v-if="page === 'solo'"><span v-if="stars(g)" class="flex gap-0.5" role="img" :aria-label="`${stars(g)} yulduz`"><GIcon v-for="i in 3" :key="i" i="star" :size="15" :class="i > stars(g) && 'opacity-30 brightness-0'" /></span><Play :size="20" class="shrink-0 text-sun" aria-hidden="true" /></template></button>
          <div v-if="page === 'edit'" class="flex gap-1 pr-2"><UiButton small :icon="Copy" :label="`${g.name}: nusxa olish`" @click="s.copyGame(g)" /><UiButton small :icon="Trash2" :label="`${g.name}: o‘chirish`" @click="kill = g" /></div></li></ul></section>
    </div></main>

    <PhoneTest v-if="phone" />
    <UiModal v-if="adding" title="Qanday karta yasaymiz?" wide @close="adding = false"><div class="grid gap-1.5 sm:grid-cols-2"><button v-for="t in TEMPLATES" :key="t.id" type="button" class="slot px-4 py-2.5 text-left hover:bg-well-2" @click="s.newGame(t)"><b class="block text-[17px] leading-tight">{{ t.name }}</b><span class="mt-0.5 block text-[14px] leading-snug text-soft">{{ t.text }}</span></button></div></UiModal>
    <UiModal v-if="kill" title="Karta o‘chirilsinmi?" @close="kill = null"><p>“{{ kill.name }}” xaritasi, binolari, personajlari va qoidalari bilan butunlay o‘chadi. Boshqa kartalarga ta’sir qilmaydi.</p><div class="mt-5 flex gap-2"><UiButton kind="danger" class="flex-1" @click="s.removeGame(kill.id); kill = null">O‘chirish</UiButton><UiButton class="flex-1" @click="kill = null">Qoldirish</UiButton></div></UiModal>
  </div>
</template>
