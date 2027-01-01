<script setup lang="ts">
/** Shu karta do‘konidagi buyumlar: nomi, rasmi, narxi, xususiyatlari va nimadan yasalishi. */
import { ChevronLeft, Copy, CopyCheck, Plus, Trash2, X } from '@lucide/vue'
import { computed, ref } from 'vue'
import GIcon from '../components/GIcon.vue'
import UiButton from '../components/UiButton.vue'
import UiModal from '../components/UiModal.vue'
import UiSlider from '../components/UiSlider.vue'
import { find } from '../domain/blocks'
import { type ActId, ACTS, type PropId, PROPS, fullPrice, GROUPS, ISTATS, itemMap, STAT_IDS, statText, tier, type ItemDef, type IStat, USES } from '../domain/items'
import { firstMode, modesOf } from '../domain/launch'
import { clone, uid } from '../domain/util'
import { ITEM_ICONS, itemPicture } from '../engine/pictures'
import { useStudio } from '../stores/studio'
const s = useStudio(), id = ref(''), open = ref(false), icons = ref(false), adding = ref(false), lib = computed(() => itemMap(s.game)), d = computed(() => lib.value.get(id.value) ?? s.game.items[0])
const TIERS = ['Oddiy', 'Birlashgan', 'Eng kuchli'], shop3 = computed(() => s.game.items.some(i => i.group)), groups = computed(() => shop3.value ? [...Object.entries(GROUPS), [undefined, 'Boshqa'] as const].map(([g, name]) => ({ name, list: s.game.items.filter(i => i.group === g) })).filter(g => g.list.length) : TIERS.map((name, t) => ({ name, list: s.game.items.filter(i => Math.min(2, tier(lib.value, i.id)) === t) })).filter(g => g.list.length))
const stats = computed(() => STAT_IDS.filter(k => d.value?.stats[k] !== undefined)), rest = computed(() => STAT_IDS.filter(k => d.value?.stats[k] === undefined))
/** O‘zidan yasaladigan narsani qism qilib bo‘lmaydi. */
const uses = (x: string, want: string, deep = 0): boolean => x === want || deep < 5 && !!lib.value.get(x)?.from.some(f => uses(f, want, deep + 1)), pool = computed(() => s.game.items.filter(i => d.value && !uses(i.id, d.value.id)))
const off = computed(() => !find(s.game, 'shop') && !modesOf(s.game).some(m => m.id === 'hero') && firstMode(s.game) === 'one' && !!find(s.game, 'hero')), none = computed(() => !!find(s.game, 'seek'))
function pick(i: string) { id.value = i; open.value = true }
function add(from?: ItemDef) { const n: ItemDef = from ? { ...clone(from), id: uid(), name: from.name + ' 2' } : { id: uid(), name: 'Yangi buyum', icon: 'tigh', price: 100, from: [], stats: { dmg: 10 } }; s.game.items.unshift(n); pick(n.id) }
function remove() {
  if (s.game.items.length < 2) return s.say('Kamida bitta buyum qolishi kerak'); const was = clone(s.game.items), g = s.game, x = d.value
  g.items = g.items.filter(i => i !== x); for (const i of g.items) i.from = i.from.filter(f => f !== x.id); open.value = false; s.say(`${x.name} o‘chirildi`, { text: 'Qaytarish', run: () => { g.items = was } })
}
</script>
<template>
  <div class="flex h-full min-h-0 wide:flex-row">
    <div class="bar min-h-0 flex-1 overflow-y-auto p-3 lg:p-6" :class="open && 'thin:hidden'">
      <div class="mx-auto max-w-4xl"><div class="flex items-start justify-between gap-3"><div><h1 class="text-[26px] leading-tight">Jihozlar</h1><p class="text-[15px] text-soft">Qahramon do‘kondan oladi va birlashtiradi. Bu yerdagi sonlar faqat “{{ s.game.name }}” kartasida ishlaydi.</p></div><UiButton :icon="Plus" @click="add()">Yangi</UiButton></div>
        <p v-if="none" class="slot mt-3 p-3 text-[15px]">Bekinmachoqda do‘kon ishlamaydi.</p><p v-else-if="off" class="slot mt-3 flex flex-wrap items-center justify-between gap-2 p-3 text-[15px]">Bu kartada do‘kon yoqilmagan.<UiButton small kind="play" @click="s.addBlock('shop')">Yoqish</UiButton></p>
        <section v-for="g in groups" :key="g.name" class="mt-5"><h2 class="mb-2 text-xl">{{ g.name }}</h2><div class="grid grid-cols-[repeat(auto-fill,minmax(6.2rem,1fr))] gap-2"><button v-for="i in g.list" :key="i.id" type="button" :aria-current="d?.id === i.id" class="px-1 pb-2 text-center text-[13px] leading-tight" :class="id === i.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="pick(i.id)"><img :src="itemPicture(i.icon)" alt="" class="mx-auto size-18 object-contain"><span class="block truncate">{{ i.name }}</span><span class="display flex items-center justify-center gap-1 text-[16px] tabular-nums"><GIcon i="coin" :size="16" />{{ fullPrice(lib, i.id) }}</span></button></div></section></div>
    </div>
    <aside v-if="d" class="bar w-full shrink-0 space-y-5 overflow-y-auto border-rim board p-3 wide:w-100 wide:border-l lg:p-4 short:w-78" :class="!open && 'thin:hidden'">
      <div class="flex items-center gap-2"><UiButton class="wide:hidden" :icon="ChevronLeft" label="Hamma jihozlar" @click="open = false" /><input v-model="d.name" aria-label="Nomi" maxlength="28" class="field display h-12 min-w-0 flex-1 px-3 text-xl!"><UiButton :icon="Copy" label="Nusxa olish" @click="add(d)" /><UiButton :icon="Trash2" label="O‘chirish" @click="remove" /></div>
      <div class="flex items-center gap-4"><button type="button" class="slot size-24 shrink-0 hover:bg-well-2" aria-label="Rasmini almashtirish" @click="icons = true"><img :src="itemPicture(d.icon)" alt="" class="size-full object-contain p-1"></button><div class="min-w-0 flex-1"><UiSlider v-model="d.price" :label="d.from.length ? 'Birlashtirish haqi' : 'Narxi'" :max="shop3 ? 3000 : 1000" :step="5" unit=" oltin" /><p v-if="d.from.length" class="text-[15px] text-soft">Qismlari bilan jami {{ fullPrice(lib, d.id) }} oltin</p></div></div>
      <div><h3 class="mb-2 text-xl">Nimadan yasaladi</h3><div class="flex flex-wrap gap-2"><button v-for="(f, i) in d.from" :key="i" type="button" class="slot flex min-h-12 items-center gap-1.5 pr-2.5 pl-1.5 text-[15px] hover:bg-well-2" :aria-label="`${lib.get(f)?.name}, olib tashlash`" @click="d.from.splice(i, 1)"><img :src="itemPicture(lib.get(f)?.icon ?? '')" alt="" class="size-10 object-contain">{{ lib.get(f)?.name }}<X :size="16" /></button><UiButton v-if="d.from.length < 4" :icon="Plus" @click="adding = true">Qism qo‘shish</UiButton></div></div>
      <p v-if="d.use" class="text-[15px]">Sarflanadi: {{ USES[d.use].text }}.</p>
      <label v-else-if="shop3" class="block"><span class="mb-1.5 block text-xl">Bosilganda</span><select class="field h-12 w-full px-3 text-[16px]" :value="d.act ?? ''" @change="e => { const v = (e.target as HTMLSelectElement).value as ActId | ''; if (v) d!.act = v; else delete d!.act }"><option value="">Hech narsa, doim ishlaydi</option><option v-for="(a, k) in ACTS" :key="k" :value="k">{{ a.name }}</option></select><span v-if="d.act" class="mt-1 block text-[14px] text-soft">{{ ACTS[d.act].text }}</span></label>
      <label v-if="shop3 && !d.use" class="block"><span class="mb-1.5 block text-xl">O‘zi ishlaydigan xususiyati</span><select class="field h-12 w-full px-3 text-[16px]" :value="d.prop ?? ''" @change="e => { const v = (e.target as HTMLSelectElement).value as PropId | ''; if (v) d!.prop = v; else delete d!.prop }"><option value="">Yo‘q</option><option v-for="(a, k) in PROPS" :key="k" :value="k">{{ a.name }}</option></select><span v-if="d.prop" class="mt-1 block text-[14px] text-soft">{{ PROPS[d.prop].text }}</span></label>
      <label v-if="shop3" class="block"><span class="mb-1.5 block text-xl">Do‘kon guruhi</span><select v-model="d.group" class="field h-12 w-full px-3 text-[16px]"><option :value="undefined">Boshqa</option><option v-for="(t, k) in GROUPS" :key="k" :value="k">{{ t }}</option></select></label>
      <p v-if="shop3" class="text-[14px] text-soft">Narxlar "Asl" jang uchun. "Tez" jangda yarmi olinadi.</p>
      <div v-if="!d.use" class="space-y-3"><h3 class="text-xl">Nima beradi</h3><div v-for="k in stats" :key="k" class="flex items-end gap-2"><UiSlider v-model="d.stats[k]!" class="flex-1" :label="ISTATS[k].name" :max="ISTATS[k].max" :step="ISTATS[k].step" :unit="ISTATS[k].unit" /><UiButton small :icon="X" :label="`${ISTATS[k].name}ni olib tashlash`" @click="delete d.stats[k]" /></div>
        <label v-if="rest.length" class="block"><span class="sr-only">Xususiyat qo‘shish</span><select class="field h-12 w-full px-3 text-[16px]" @change="e => { const t = e.target as HTMLSelectElement, k = t.value as IStat; if (k) d.stats[k] = Math.max(ISTATS[k].step, Math.round(ISTATS[k].max / 10)); t.value = '' }"><option value="">Xususiyat qo‘shish…</option><option v-for="k in rest" :key="k" :value="k">{{ ISTATS[k].name }}</option></select></label></div>
      <UiButton class="w-full" :icon="CopyCheck" @click="s.toAll('items', d.id)">Hamma kartaga shunday qo‘yish</UiButton>
    </aside>
    <UiModal v-if="icons" title="Rasmi" @close="icons = false"><div class="grid grid-cols-5 gap-2"><button v-for="i in ITEM_ICONS" :key="i" type="button" :aria-pressed="d.icon === i" class="aspect-square" :class="d.icon === i ? 'slot-on' : 'slot hover:bg-well-2'" @click="d.icon = i; icons = false"><img :src="itemPicture(i)" alt="" class="size-full object-contain p-1"></button></div></UiModal>
    <UiModal v-if="adding" title="Qaysi qism?" @close="adding = false"><div class="grid grid-cols-3 gap-2"><button v-for="i in pool" :key="i.id" type="button" class="slot px-1 pb-2 text-center text-[13px] leading-tight hover:bg-well-2" :title="Object.entries(i.stats).map(([k, v]) => statText(k as IStat, v!)).join(', ')" @click="d.from.push(i.id); adding = false"><img :src="itemPicture(i.icon)" alt="" class="mx-auto size-16 object-contain">{{ i.name }}</button></div></UiModal>
  </div>
</template>
