<script setup lang="ts">
import { Crown, LogIn, Play, Plus } from '@lucide/vue'
import { computed, onMounted, ref, watch } from 'vue'
import { characterThumb } from '../engine/thumbs'
import { canOnline, useNet } from '../stores/net'
import { useStudio } from '../stores/studio'
import ModePick from './ModePick.vue'
import UiButton from './UiButton.vue'
import UiModal from './UiModal.vue'
const invited = new URLSearchParams(location.search).has('xona'), s = useStudio(), net = useNet(), code = ref(new URLSearchParams(location.search).get('xona') ?? '')
const sides = computed(() => (net.sided ? net.sided.split('|') : []))
const links = computed(() => (['localhost', '127.0.0.1'].includes(location.hostname) ? net.lan.map(a => `http://${a}${location.port ? ':' + location.port : ''}`) : [location.origin]).map(u => `${u}/?xona=${net.code}`))
onMounted(() => net.lobby())
watch(() => [s.data.current, net.role, s.choice], () => net.lobby())
const first = () => { if (s.choice.mode === 'towers') s.choose({ mode: 'both' }) }; watch(() => net.role, r => { if (r === 'host') first() }, { immediate: true })
const need = computed(() => s.issues.length > 0)
async function copy(t: string) { try { await navigator.clipboard.writeText(t); s.say('Havola nusxalandi') } catch { s.say('Nusxalab bo‘lmadi, havolani qo‘lda ko‘chiring') } }
</script>
<template>
  <UiModal title="Multiplayer" @close="s.online = false">
    <p v-if="!canOnline">Onlayn o‘yin dasturning kompyuterdagi nusxasida ishlaydi: <b class="font-medium">ishga-tushirish.bat</b> ni oching, shu tugmani bosing va xona oching. Shu Wi-Fi dagi telefonlar ko‘rsatilgan manzil orqali qo‘shiladi.</p>
    <div v-else-if="!net.role" class="flex flex-col gap-5">
      <label class="-order-2 block text-[15px]">Ismingiz<input v-model="s.data.settings.name" maxlength="20" placeholder="Masalan, Ali" class="mt-1 h-12 w-full slot px-3"></label>
      <div class="slot p-4"><h3 class="text-xl">Xona ochish</h3><p class="mt-1 text-[15px] text-soft">Do‘stlaringizga kod chiqadi, ular shu kod bilan kiradi.</p><select v-model="s.data.current" aria-label="Karta" class="field display mt-3 h-12 w-full px-3 text-lg"><option v-for="g in s.data.games" :key="g.id" :value="g.id">{{ g.name }}</option></select><UiButton kind="main" class="mt-3 w-full" :icon="Plus" :disabled="net.busy || need" @click="net.host()">Xona ochish</UiButton><p v-if="need" class="mt-2 text-[15px]">Avval bu kartaning qoidalaridagi kamchiliklarni tuzating.</p></div>
      <form :class="invited && '-order-1'" class="slot p-4" @submit.prevent="code.length === 4 && net.join(code)"><h3 class="text-xl">Xonaga kirish</h3><div class="mt-3 flex gap-2"><input v-model="code" inputmode="numeric" maxlength="4" placeholder="4 xonali kod" aria-label="Xona kodi" class="h-12 min-w-0 flex-1 field px-3 text-center text-xl! font-semibold tabular-nums placeholder:text-base placeholder:font-normal"><UiButton kind="main" class="h-12!" :icon="LogIn" :disabled="net.busy || code.length !== 4" @click="net.join(code)">Kirish</UiButton></div></form>
      <p v-if="net.error" role="alert" class="slot bg-anor! px-4 py-3">{{ net.error }}</p>
    </div>
    <div v-else class="space-y-5">
      <div class="slot p-4 text-center text-white"><p>{{ net.title }}</p><p class="display text-6xl text-sun tracking-wider tabular-nums">{{ net.code }}</p>
        <template v-if="net.role === 'host'"><p class="mt-1 text-[15px] text-soft">Do‘stlaringiz shu manzilni ochsin:</p><button v-for="l in links" :key="l" type="button" class="mt-1 block w-full rounded-xl bg-well px-2 py-2 text-[15px] break-all" @click="copy(l)">{{ l }}</button></template></div>
      <ModePick v-if="net.role === 'host'" friends />
      <section><h3 class="mb-2 text-xl">O‘yinchilar</h3><ul class="space-y-1.5"><li v-for="p in net.peers" :key="p.id" class="flex h-11 items-center gap-2 slot px-3"><Crown v-if="!p.id" :size="18" aria-label="Xona egasi" /><span class="min-w-0 flex-1 truncate font-medium">{{ p.name }}<template v-if="p.id === net.me"> (siz)</template></span><span v-if="sides.length" class="text-[15px]">{{ sides[p.side] }}</span></li></ul></section>
      <section v-if="sides.length && net.mine"><h3 class="mb-2 text-xl">Tomoningiz</h3><div class="grid grid-cols-2 gap-2"><UiButton v-for="(t, i) in sides" :key="t" :on="net.mine.side === i" @click="net.choose(net.mine.char, i as 0 | 1)">{{ t }}</UiButton></div></section>
      <section v-if="net.mine && net.chars.length"><h3 class="mb-2 text-xl">Personajingiz</h3><div class="no-bar flex gap-2 overflow-x-auto"><button v-for="c in net.chars" :key="c.id" type="button" :aria-pressed="net.mine.char === c.id" class="w-20 shrink-0 rounded-xl pb-1.5 text-center text-[13px] leading-tight" :class="net.mine.char === c.id ? 'slot-on font-semibold' : 'slot'" @click="net.choose(c.id, net.mine.side)"><img v-if="characterThumb(c)" :src="characterThumb(c)" alt="" class="size-20 object-contain"><span v-else class="block size-20" />{{ c.name }}</button></div></section>
      <div class="flex gap-2"><UiButton v-if="net.role === 'host'" kind="play" class="flex-1" :icon="Play" :disabled="need" @click="net.begin()">Boshlash</UiButton><p v-else class="flex-1 self-center text-soft">Xona egasi boshlashini kuting.</p><UiButton @click="net.leave()">Xonadan chiqish</UiButton></div>
    </div>
  </UiModal>
</template>
