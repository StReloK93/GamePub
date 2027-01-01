<script setup lang="ts">
import { ChevronLeft, Play, Settings, TriangleAlert } from '@lucide/vue'
import { onMounted, ref, watch, type Component } from 'vue'
import OnlineModal from './components/OnlineModal.vue'
import { gameNeeds } from './engine/gameScene'
import { whenReady } from './engine/models'
import { stage } from './engine/stage'
import { starterAssets } from './domain/assets'
import { starterCharacters } from './domain/characters'
import { initSound, music, play, volumes } from './engine/sound'
import { canOnline, useNet } from './stores/net'
import GIcon, { type IconId } from './components/GIcon.vue'
import StartModal from './components/StartModal.vue'
import SettingsModal from './components/SettingsModal.vue'
import UiButton from './components/UiButton.vue'
import { useStudio, type View } from './stores/studio'
import AssetsView from './views/AssetsView.vue'
import CharactersView from './views/CharactersView.vue'
import GamesView from './views/GamesView.vue'
import MapView from './views/MapView.vue'
import PlayView from './views/PlayView.vue'
import ItemsView from './views/ItemsView.vue'
import RulesView from './views/RulesView.vue'
const s = useStudio(), net = useNet(), settings = ref(false)
initSound()
watch(() => [s.data.settings.sound, s.data.settings.music], ([a, b]) => volumes(a, b), { immediate: true })
watch(() => s.view, v => { if (v !== 'play') music(s.editing ? 'calm' : 'menu') }, { immediate: true })
addEventListener('click', e => { if ((e.target as HTMLElement).closest?.('button')) play('click') })
// O‘yin ochilishidan oldin unga kerakli modellar yuklab olinadi
const loaded = ref(false)
watch(() => s.view, async v => {
  loaded.value = false; if (v !== 'play') return
  const m = net.start, g = s.run ?? s.game; await whenReady(s.stress ? [...starterCharacters(), ...starterAssets()] : m ? [...m.chars, ...gameNeeds(m.game, new Map(), new Map(m.assets.map(a => [a.id, a])), m.assets.find(a => a.kind === 'castle'))] : gameNeeds(g, new Map(g.characters.map(c => [c.id, c])), new Map(g.assets.map(a => [a.id, a])), s.baseLook(g)), stage.quality.hi)
  if (s.view === 'play') loaded.value = true
}, { immediate: true })
onMounted(() => { if (canOnline && new URLSearchParams(location.search).get('xona')) s.online = true })
const NAV: { id: View; name: string; icon: IconId }[] = [{ id: 'map', name: 'Xarita', icon: 'map' }, { id: 'assets', name: 'Binolar', icon: 'castle' }, { id: 'characters', name: 'Personajlar', icon: 'hero' }, { id: 'items', name: 'Jihozlar', icon: 'cart' }, { id: 'rules', name: 'Qoidalar', icon: 'puzzle' }]
const VIEWS: Record<View, Component> = { games: GamesView, characters: CharactersView, assets: AssetsView, map: MapView, items: ItemsView, rules: RulesView, play: PlayView }
</script>
<template>
  <div class="flex h-dvh flex-col wide:flex-row-reverse">
    <div class="flex min-h-0 min-w-0 flex-1 flex-col">
      <header v-if="s.editing" class="z-10 flex h-16 shrink-0 items-center gap-2 border-b border-rim board px-2 lg:px-4 short:h-12">
        <UiButton :icon="ChevronLeft" label="Kartalar ro‘yxatiga qaytish" @click="s.go('games')"><span class="max-sm:hidden">Kartalar</span></UiButton>
        <label class="flex min-w-0 flex-1 items-center gap-2"><span class="sr-only">Ochiq karta</span><select v-model="s.data.current" class="field display h-12 min-w-0 truncate px-3 text-lg sm:max-w-80 short:h-10 short:text-base"><option v-for="g in s.data.games" :key="g.id" :value="g.id">{{ g.name }}</option></select></label>
        <UiButton :icon="Settings" label="Sozlamalar" @click="settings = true" />
        <UiButton kind="play" :icon="s.issues.length ? TriangleAlert : Play" label="O‘ynab ko‘rish" @click="s.ask()"><span class="max-sm:sr-only">O‘ynab ko‘rish</span></UiButton>
      </header>
      <main class="min-h-0 flex-1"><p v-if="s.view === 'play' && !loaded" class="fixed inset-0 z-30 grid place-items-center bg-table text-xl text-soft" role="status">Yuklanmoqda…</p><component :is="VIEWS[s.view]" v-else :key="s.view + (s.view === 'assets' || s.view === 'characters' || s.view === 'items' ? s.game.id : '')" v-bind="s.view === 'games' ? { onSettings: () => (settings = true) } : {}" /></main>
    </div>
    <nav v-if="s.editing" aria-label="Redaktor bo‘limlari" class="z-20 flex shrink-0 gap-1 border-rim board p-1.5 pb-2 thin:border-t wide:w-28 wide:flex-col wide:gap-2.5 wide:border-r wide:p-2.5 short:w-21 short:gap-1 short:p-1.5">
      <button v-for="n in NAV" :key="n.id" type="button" :aria-current="s.view === n.id ? 'page' : undefined" class="display flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[11.5px] thin:h-15 sm:text-[14px] wide:h-20 wide:flex-none short:h-auto short:min-h-0 short:flex-1 short:text-[12px]" :class="s.view === n.id ? 'gbtn-on' : 'gbtn-ghost'" @click="s.go(n.id)"><GIcon :i="n.icon" :size="25" />{{ n.name }}</button>
    </nav>
    <SettingsModal v-if="settings" @close="settings = false" />
    <StartModal v-if="s.setup && s.view !== 'play'" />
    <OnlineModal v-if="s.online" />
    <Transition name="pop"><div v-if="s.toast" role="status" class="panel fixed top-[20dvh] sm:top-20 left-1/2 z-70 flex w-max max-w-[90vw] -translate-x-1/2 items-center gap-3 px-4 py-2.5 text-center" :class="!s.toastDo && 'pointer-events-none'">{{ s.toast }}<UiButton v-if="s.toastDo" kind="play" small @click="s.toastDo.run(); s.hush()">{{ s.toastDo.text }}</UiButton></div></Transition>
  </div>
</template>
