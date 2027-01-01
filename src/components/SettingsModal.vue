<script setup lang="ts">
import { Download, Gauge, Upload } from '@lucide/vue'
import { ref } from 'vue'
import { LANG, LANGS, setLang } from '../lang'
import { useStudio } from '../stores/studio'
import QuickSettings from './QuickSettings.vue'
import UiSeg from './UiSeg.vue'
import UiButton from './UiButton.vue'
import UiModal from './UiModal.vue'
const emit = defineEmits<{ close: [] }>(), s = useStudio(), sure = ref(false), file = ref<HTMLInputElement>()
const T = [{ id: 'main', name: 'O‘yin' }, { id: 'files', name: 'Ishlarim' }, { id: 'info', name: 'Mualliflar' }] as const, tab = ref<typeof T[number]['id']>('main')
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
    <div role="tablist" aria-label="Sozlamalar" class="mb-4 flex gap-1 rounded-xl bg-edge/50 p-0.75"><button v-for="t in T" :key="t.id" role="tab" type="button" :aria-selected="tab === t.id" class="h-9 flex-1 rounded-[10px] text-[15px] font-medium" :class="tab === t.id ? 'bg-well-2' : 'text-soft hover:text-pale'" @click="tab = t.id">{{ t.name }}</button></div>
    <div v-if="tab === 'main'" class="space-y-2"><UiSeg label="Til" :of="LANGS" :model-value="LANG" @update:model-value="setLang" /><QuickSettings /></div>
    <div v-else-if="tab === 'files'" class="space-y-2">
      <div class="flex gap-2"><UiButton class="flex-1" :icon="Download" @click="save">Faylga saqlash</UiButton><UiButton class="flex-1" :icon="Upload" @click="file!.click()">Fayldan ochish</UiButton><input ref="file" type="file" accept=".json,application/json" class="hidden" @change="open"></div>
      <UiButton class="w-full" :icon="Gauge" @click="emit('close'); s.play(true)">Shu qurilmani sinash (13 soniya)</UiButton>
      <UiButton v-if="!sure" kind="danger" class="w-full" @click="sure = true">Hammasini boshidan boshlash</UiButton><template v-else><p class="pt-2">Barcha kartalaringiz o‘chadi, boshlang‘ich to‘plam qaytadi.</p><div class="flex gap-2"><UiButton kind="danger" class="flex-1" @click="s.reset(); emit('close')">Ha, o‘chirilsin</UiButton><UiButton class="flex-1" @click="sure = false">Yo‘q</UiButton></div></template></div>
    <div v-else class="text-[14px] text-soft"><p class="mb-1.5">Mahorat belgilari: game-icons.net (Lorc, Delapouite va boshqalar) (<a class="underline" href="https://game-icons.net" target="_blank" rel="noopener">manba</a>), <a class="underline" href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a></p><p>Ovozlar: “Oculus Audio Pack 01” by Oculus VR, LLC (<a class="underline" href="https://developers.meta.com/vr/downloads/package/oculus-audio-pack-1/" target="_blank" rel="noopener">manba</a>), licensed under <a class="underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>. Files renamed to the UCS naming convention; OGG previews transcoded from the original WAVs. Kesib, birlashtirib, MP3 ga o‘girdik.</p>
      <p class="mt-1.5">Kenney “Impact Sounds”, “Interface Sounds” (CC0). Musiqa: OpenGameArt, CC0. Bosh sahifa rasmi va uch yo‘l jangi musiqasi: ElevenLabs. 3D modellar: mint.gg va Poly Haven, CC0.</p></div>
  </UiModal>
</template>
