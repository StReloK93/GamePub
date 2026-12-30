<script setup lang="ts">
import { Play, Settings, TriangleAlert } from '@lucide/vue'
import { onMounted, ref, watch, type Component } from 'vue'
import OnlineModal from './components/OnlineModal.vue'
import { initSound, music, play, volumes } from './engine/sound'
import { canOnline } from './stores/net'
import GMetal from './components/GMetal.vue'
import GIcon, { type IconId } from './components/GIcon.vue'
import SettingsModal from './components/SettingsModal.vue'
import UiButton from './components/UiButton.vue'
import { useStudio, type View } from './stores/studio'
import AssetsView from './views/AssetsView.vue'
import CharactersView from './views/CharactersView.vue'
import GamesView from './views/GamesView.vue'
import MapView from './views/MapView.vue'
import PlayView from './views/PlayView.vue'
import RulesView from './views/RulesView.vue'
const s = useStudio(), settings = ref(false)
initSound()
watch(() => [s.data.settings.sound, s.data.settings.music], ([a, b]) => volumes(a, b), { immediate: true })
watch(() => s.view, v => { if (v !== 'play') music('calm') }, { immediate: true })
addEventListener('click', e => { if ((e.target as HTMLElement).closest?.('button')) play('click') })
onMounted(() => { if (canOnline && new URLSearchParams(location.search).get('xona')) s.online = true })
const NAV: { id: View; name: string; icon: IconId }[] = [{ id: 'games', name: 'O‘yinlar', icon: 'pad' }, { id: 'characters', name: 'Personajlar', icon: 'hero' }, { id: 'assets', name: 'Buyumlar', icon: 'castle' }, { id: 'map', name: 'Xarita', icon: 'map' }, { id: 'rules', name: 'Qoidalar', icon: 'puzzle' }]
const VIEWS: Record<View, Component> = { games: GamesView, characters: CharactersView, assets: AssetsView, map: MapView, rules: RulesView, play: PlayView }
</script>
<template>
  <GMetal />
  <div class="flex h-dvh flex-col lg:flex-row-reverse">
    <div class="flex min-h-0 min-w-0 flex-1 flex-col">
      <header v-if="s.view !== 'play' && s.view !== 'games'" class="z-10 flex h-16 shrink-0 items-center gap-2 border-b border-rim board px-2 lg:px-4">
        <label class="flex min-w-0 flex-1 items-center gap-2"><span class="display shrink-0 text-lg text-soft max-sm:sr-only">Ochiq o‘yin</span><select v-model="s.data.current" class="field display h-12 min-w-0 truncate px-3 text-lg sm:max-w-80"><option v-for="g in s.data.games" :key="g.id" :value="g.id">{{ g.name }}</option></select></label>
        <UiButton :icon="Settings" label="Sozlamalar" @click="settings = true" />
        <UiButton kind="play" :icon="s.issues.length ? TriangleAlert : Play" @click="s.play()">O‘ynash</UiButton>
      </header>
      <main class="min-h-0 flex-1"><component :is="VIEWS[s.view]" :key="s.view" v-bind="s.view === 'games' ? { onSettings: () => (settings = true) } : {}" /></main>
    </div>
    <nav v-if="s.view !== 'play'" aria-label="Bo‘limlar" class="z-20 flex shrink-0 gap-1 border-rim board p-1.5 pb-2 max-lg:border-t lg:w-28 lg:flex-col lg:gap-2.5 lg:border-r lg:p-2.5">
      <button v-for="n in NAV" :key="n.id" type="button" :aria-current="s.view === n.id ? 'page' : undefined" class="gbtn display flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 text-[12px] max-lg:h-16 sm:text-[14px] lg:h-22 lg:flex-none" :class="s.view === n.id ? 'gbtn-on' : 'gbtn-dark'" @click="s.go(n.id)"><GIcon :i="n.icon" disc class="size-8 lg:size-12" />{{ n.name }}</button>
    </nav>
    <SettingsModal v-if="settings" @close="settings = false" />
    <OnlineModal v-if="s.online" />
    <Transition name="pop"><p v-if="s.toast" role="status" class="slot pointer-events-none fixed top-20 left-1/2 z-70 w-max max-w-[90vw] -translate-x-1/2 px-4 py-2.5 text-center">{{ s.toast }}</p></Transition>
  </div>
</template>
