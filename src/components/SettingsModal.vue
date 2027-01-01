<script setup lang="ts">
import FullButton from './FullButton.vue'
import { Download, Gauge, Upload } from '@lucide/vue'
import { ref } from 'vue'
import { LANG, setLang } from '../lang'
import { stage, type Quality } from '../engine/stage'
import { useStudio } from '../stores/studio'
import ControlPick from './ControlPick.vue'
import LookSwitches from './LookSwitches.vue'
import UiButton from './UiButton.vue'
import UiModal from './UiModal.vue'
import UiSlider from './UiSlider.vue'
const emit = defineEmits<{ close: [] }>(), s = useStudio(), sure = ref(false), file = ref<HTMLInputElement>()
const Q: { id: Quality; name: string; text: string }[] = [{ id: 'auto', name: 'Avto', text: 'Qurilmaga qarab o‘zi tanlaydi' }, { id: 'low', name: 'Tez', text: 'Eski telefonlar uchun' }, { id: 'mid', name: 'O‘rta', text: 'Tiniqroq, soyasi oddiy' }, { id: 'high', name: 'Tiniq', text: 'Kompyuter uchun, haqiqiy soyalar' }]
function set(q: Quality) { s.data.settings.quality = q; stage.setQuality(q) }
/** Havoladagi nusxada brauzer oddiy yuklab olishni to‘sadi, shuning uchun u yerda Claude oynasining o‘z usuli ishlatiladi. */
async function save() {
  const c = (window as unknown as { claude?: { use(n: string): Promise<{ save(f: { filename: string; data: string }): Promise<unknown> } | null> } }).claude
  if (c) { try { const d = await c.use('downloads'); if (!d) return s.say('Bu yerda faylga saqlab bo‘lmaydi'); await d.save({ filename: 'oyin-ustaxonasi.json', data: JSON.stringify(s.data) }) } catch { s.say('Fayl saqlanmadi') } return }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(s.data)], { type: 'application/json' })); a.download = 'oyin-ustaxonasi.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
async function open(e: Event) { const f = (e.target as HTMLInputElement).files?.[0]; if (!f) return; try { if (!s.replaceAll(JSON.parse(await f.text()))) throw 0; s.say('Fayl ochildi'); emit('close') } catch { s.say('Bu fayl o‘qilmadi. O‘yin ustaxonasi saqlagan .json faylni tanlang') } }
</script>
<template>
  <UiModal title="Sozlamalar" @close="emit('close')">
    <h3 class="mb-2 text-xl">Language / Til</h3>
    <div class="mb-5 grid grid-cols-2 gap-2"><button v-for="[l, t] in ([['en', 'English'], ['uz', 'O‘zbekcha']] as const)" :key="l" type="button" :lang="l" :aria-pressed="LANG === l" class="display h-12 rounded-xl text-lg" :class="LANG === l ? 'slot-on' : 'slot hover:bg-well-2'" @click="setLang(l)">{{ t }}</button></div>
    <h3 class="mb-2 text-xl">Grafika</h3>
    <div class="grid grid-cols-2 gap-2"><button v-for="q in Q" :key="q.id" type="button" :aria-pressed="s.data.settings.quality === q.id" class="rounded-xl px-3 py-2.5 text-left" :class="s.data.settings.quality === q.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="set(q.id)"><b class="display block text-lg">{{ q.name }}</b><span class="text-[14px]">{{ q.text }}</span></button></div>
    <h3 class="mt-5 mb-2 text-xl">Boshqaruv</h3><ControlPick />
    <h3 class="mt-5 mb-1 text-xl">Ko‘rinish</h3><FullButton text class="mb-2 w-full" /><LookSwitches />
    <h3 class="mt-5 mb-1 text-xl">Ovoz</h3><UiSlider v-model="s.data.settings.sound" label="Tovushlar" /><UiSlider v-model="s.data.settings.music" label="Musiqa" />
    <label class="mt-4 flex h-11 items-center justify-between">O‘yinda FPS ko‘rsatilsin<input v-model="s.data.settings.fps" type="checkbox" class="size-6 accent-sun"></label>
    <label class="flex h-11 items-center justify-between">Kichik xarita ko‘rsatilsin<input :checked="s.data.settings.mini !== false" type="checkbox" class="size-6 accent-sun" @change="s.data.settings.mini = ($event.target as HTMLInputElement).checked"></label>
    <UiButton class="mt-2 w-full" :icon="Gauge" @click="emit('close'); s.play(true)">Shu qurilmani sinash (13 soniya)</UiButton>
    <h3 class="mt-6 mb-2 text-xl">Hamma ishlarim</h3><div class="flex gap-2"><UiButton class="flex-1" :icon="Download" @click="save">Faylga saqlash</UiButton><UiButton class="flex-1" :icon="Upload" @click="file!.click()">Fayldan ochish</UiButton><input ref="file" type="file" accept=".json,application/json" class="hidden" @change="open"></div>
    <div class="mt-6 border-t border-line pt-4"><UiButton v-if="!sure" kind="danger" class="w-full" @click="sure = true">Hammasini boshidan boshlash</UiButton><template v-else><p>Barcha kartalaringiz o‘chadi, boshlang‘ich to‘plam qaytadi.</p><div class="mt-3 flex gap-2"><UiButton kind="danger" class="flex-1" @click="s.reset(); emit('close')">Ha, o‘chirilsin</UiButton><UiButton class="flex-1" @click="sure = false">Yo‘q</UiButton></div></template></div>
    <details class="mt-5 text-[14px] text-soft"><summary class="flex min-h-11 cursor-pointer items-center">Ovoz va modellar mualliflari</summary>
      <p>Ovozlar: “Oculus Audio Pack 01” by Oculus VR, LLC (<a class="underline" href="https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/" target="_blank" rel="noopener">manba</a>), licensed under <a class="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Files renamed to the UCS naming convention; OGG previews transcoded from the original WAVs. Kesib, birlashtirib, MP3 ga o‘girdik.</p>
      <p class="mt-1.5">Kenney “Impact Sounds”, “Interface Sounds” (CC0). Musiqa: OpenGameArt, CC0. 3D modellar: mint.gg va Poly Haven, CC0.</p></details>
  </UiModal>
</template>
