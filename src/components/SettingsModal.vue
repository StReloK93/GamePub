<script setup lang="ts">
import { Download, Gauge, Upload } from '@lucide/vue'
import { ref } from 'vue'
import { stage, type Quality } from '../engine/stage'
import { useStudio } from '../stores/studio'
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
    <h3 class="mb-2 text-xl">Grafika</h3>
    <div class="grid grid-cols-2 gap-2"><button v-for="q in Q" :key="q.id" type="button" :aria-pressed="s.data.settings.quality === q.id" class="rounded-sm px-3 py-2.5 text-left" :class="s.data.settings.quality === q.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="set(q.id)"><b class="display block text-lg">{{ q.name }}</b><span class="text-[14px]">{{ q.text }}</span></button></div>
    <h3 class="mt-5 mb-1 text-xl">Ovoz</h3><UiSlider v-model="s.data.settings.sound" label="Tovushlar" /><UiSlider v-model="s.data.settings.music" label="Musiqa" />
    <label class="mt-4 flex h-11 items-center justify-between">O‘yinda FPS ko‘rsatilsin<input v-model="s.data.settings.fps" type="checkbox" class="size-6 accent-sun"></label>
    <UiButton class="mt-2 w-full" :icon="Gauge" @click="emit('close'); s.play(true)">Shu qurilmani sinash (13 soniya)</UiButton>
    <h3 class="mt-6 mb-2 text-xl">Hamma ishlarim</h3><div class="flex gap-2"><UiButton class="flex-1" :icon="Download" @click="save">Faylga saqlash</UiButton><UiButton class="flex-1" :icon="Upload" @click="file!.click()">Fayldan ochish</UiButton><input ref="file" type="file" accept=".json,application/json" class="hidden" @change="open"></div>
    <div class="mt-6 border-t border-line pt-4"><UiButton v-if="!sure" kind="danger" class="w-full" @click="sure = true">Hammasini boshidan boshlash</UiButton><template v-else><p>Barcha o‘yin, personaj va buyumlaringiz o‘chadi, boshlang‘ich to‘plam qaytadi.</p><div class="mt-3 flex gap-2"><UiButton kind="danger" class="flex-1" @click="s.reset(); emit('close')">Ha, o‘chirilsin</UiButton><UiButton class="flex-1" @click="sure = false">Yo‘q</UiButton></div></template></div>
  </UiModal>
</template>
