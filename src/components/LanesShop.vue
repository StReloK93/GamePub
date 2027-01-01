<script setup lang="ts">
/** Uch yo‘l do‘koni: to‘liq ekran. Chapda bo‘limlar, o‘rtada buyumlar (faqat rasm, nom, narx), o‘ngda tanlanganining hamma ma’lumoti. Har bo‘lim va har katakning o‘z tugmasi bor. */
import { Check, Plus, Star, Target, Truck, X } from '@lucide/vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { ACTS, PROPS, advise, BAG, canBuy, fullPrice, ISTATS, quote, sellPrice, shelf, shopTabs, USES, type IStat, type ItemDef, type ShopTab } from '../domain/items'
import type { Sim } from '../domain/sim'
import { itemPicture } from '../engine/pictures'
import GIcon from './GIcon.vue'
import UiButton from './UiButton.vue'
const p = defineProps<{ sim: Sim; me: number; /** Har yangilanishda o‘sadi */ n: number; pc: boolean; home: boolean; goal: string; tab: ShopTab }>()
const emit = defineEmits<{ buy: [id: string]; drop: [i: number]; goal: [id: string]; close: [] }>()
const hero = p.sim.players[p.me].unit?.def.id ?? ''
const lib = computed(() => p.sim.lib), P = () => p.sim.players[p.me], now = computed(() => { void p.n; const q = P(), o = p.sim.owned(q); return { gold: Math.floor(q.purse), bag: [...q.items], list: o.list, stock: { ...q.stock }, mail: q.mail.map(m => ({ id: m.id, t: Math.ceil(m.t) })) } })
const tip = computed(() => advise(lib.value, now.value.list, now.value.gold, P().unit!.def, p.goal)), tabs = computed(() => shopTabs(lib.value, hero)), tab = ref<ShopTab>(p.tab)
const list = computed(() => shelf(lib.value, hero).filter(i => tab.value === 'boshqa' ? !i.group : i.group === tab.value))
const star = (i: string) => i === tip.value.goal || i === tip.value.buy, KEYS = 'QWERASDFZXCV', sel = ref(''), mine = ref(-1), box = ref<HTMLElement>()
const first = () => { sel.value = (list.value.find(i => star(i.id)) ?? list.value[0])?.id ?? ''; mine.value = -1 }; first()
watch(tab, () => { box.value?.scrollTo(0, 0) })
const d = computed(() => lib.value.get(sel.value)), full = computed(() => fullPrice(lib.value, sel.value)), stats = computed(() => Object.entries(d.value?.stats ?? {}) as [IStat, number][])
/** Buyumning holati: narxi, olsa bo‘ladimi va bo‘lmasa nega. */
function state(i: ItemDef) {
  const u = i.use, pay = quote(lib.value, now.value.list, i.id).pay, max = !!u && now.value.stock[u] + now.value.mail.filter(m => m.id === i.id).length >= USES[u].max, no = max ? 'max' : canBuy(lib.value, now.value.list, i.id, now.value.gold), left = [...now.value.list], got = i.from.filter(f => { const k = left.indexOf(f); if (k < 0) return false; left.splice(k, 1); return true }).length
  return { pay, no, got, word: no === 'max' ? u === 'bird' ? 'Sizda bor' : 'Yetarli' : no === 'full' ? 'Sumka to‘la' : no === 'gold' ? `yana ${pay - now.value.gold}` : i.from.length && got === i.from.length ? 'Yig‘ish' : 'Olish' }
}
const rows = computed(() => list.value.map(i => ({ i, ...state(i), have: now.value.list.includes(i.id) }))), cur = computed(() => d.value && state(d.value))
const parts = computed(() => { const left = [...now.value.list]; return (d.value?.from ?? []).map(f => { const k = left.indexOf(f); if (k >= 0) left.splice(k, 1); return { id: f, have: k >= 0, name: lib.value.get(f)?.name ?? '', icon: lib.value.get(f)?.icon ?? '', price: fullPrice(lib.value, f) } }) }), into = computed(() => shelf(lib.value, hero).filter(i => i.from.includes(sel.value)))
const trip = computed(() => { void p.n; return Math.ceil(p.sim.trip(P(), sel.value)) }), why = computed(() => cur.value?.no === 'gold' ? `Yana ${cur.value.pay - now.value.gold} oltin kerak` : cur.value?.no === 'full' ? 'Avval bitta buyumni soting yoki yig‘ing' : cur.value?.no ? '' : trip.value ? `Kuryer ${trip.value} soniyada olib keladi` : 'Uydasiz, darrov olasiz')
function open(g: ShopTab) { hit = ''; tab.value = g; first() }
function look(i: string) { sel.value = i; mine.value = -1 }
function jump(i: string) { const g = lib.value.get(i)?.group; if (!list.value.some(x => x.id === i)) tab.value = g ?? 'boshqa'; look(i); requestAnimationFrame(() => box.value?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' })) }
function own(i: number) { const b = now.value.bag[i]; if (!b) return; look(b); mine.value = i }
/** Olingani sarlavha ostida yoziladi: ro‘yxatni hech narsa to‘smaydi. */
const note = ref(''); let nt = 0, want = ''
function buy(i: string) { look(i); want = i; emit('buy', i) }
watch(now, (a, b) => { if (!want || (a.gold >= b.gold)) return; const q = lib.value.get(want)?.name ?? ''; note.value = a.mail.length > b.mail.length ? `${q}: kuryer olib kelyapti` : `${q} olindi`; want = ''; clearTimeout(nt); nt = window.setTimeout(() => { note.value = '' }, 2600) }); onBeforeUnmount(() => clearTimeout(nt))
function sell() { emit('drop', mine.value); mine.value = -1 }
/** Tugmalar: raqam – bo‘lim, harf – katak. Shu harf ikkinchi marta bosilsa (yoki Enter) olinadi. */
let hit = ''
function key(e: KeyboardEvent) {
  const t = /^Digit(\d)$/.exec(e.code); if (t) { const g = tabs.value[(+t[1] + 9) % 10]; if (g) open(g.id); return !!g }
  if (e.code === 'Enter' || e.code === 'Space') { if (mine.value < 0 && d.value && !cur.value?.no) buy(d.value.id); return true }
  const r = rows.value[KEYS.indexOf(e.code.replace('Key', ''))]; if (!r || !e.code.startsWith('Key')) return false; if ((e.shiftKey || (hit === r.i.id && sel.value === hit && mine.value < 0)) && !r.no) buy(r.i.id); else look(r.i.id); hit = r.i.id; return true
}
defineExpose({ key })
</script>
<template>
  <section role="dialog" aria-label="Do‘kon" class="absolute inset-0 z-20 flex flex-col bg-[#151d18]" @contextmenu.prevent>
    <header class="flex shrink-0 items-center gap-3 px-3 py-2 lg:px-6 lg:py-3"><div class="min-w-0"><h2 class="truncate text-[21px] leading-tight lg:text-[26px]">{{ tabs.find(t => t.id === tab)?.name }}</h2><p v-if="note" role="status" class="truncate text-[14px] leading-tight font-semibold text-sun"><Check :size="15" class="mr-1 inline" aria-hidden="true" />{{ note }}</p><p v-else class="truncate text-[13px] leading-tight text-soft"><template v-if="now.mail.length"><Truck :size="14" class="mr-1 inline" aria-hidden="true" />{{ now.mail.map(m => `${lib.get(m.id)?.name} ${m.t} s`).join(', ') }}</template><template v-else>{{ home ? 'Uydasiz, darrov olasiz' : 'Kuryer qush olib keladi' }}</template></p></div>
      <span class="ml-auto flex items-center gap-1.5 text-[24px] leading-none font-semibold text-gold tabular-nums" data-c="gold"><GIcon i="coin" :size="24" label="Oltin" />{{ now.gold }}</span><button type="button" class="slot grid size-11 shrink-0 place-items-center hover:bg-well-2" aria-label="Yopish" title="Yopish (B)" @click="emit('close')"><X :size="22" /></button></header>
    <div class="flex min-h-0 flex-1 flex-col gap-2 px-3 short:flex-row lg:flex-row lg:gap-5 lg:px-6">
      <!-- Bo‘limlar -->
      <div role="tablist" aria-label="Do‘konlar" aria-orientation="vertical" class="bar grid shrink-0 gap-1 thin:order-last thin:grid-cols-5 short:w-34 short:content-start short:overflow-y-auto lg:w-56 lg:content-start lg:gap-1.5"><button v-for="(t, i) in tabs" :key="t.id" type="button" role="tab" :aria-selected="tab === t.id" class="flex min-w-0 items-center rounded-xl leading-none thin:h-14 thin:flex-col thin:justify-center thin:gap-0.5 thin:px-0.5 thin:text-[10.5px] short:h-9 short:gap-1.5 short:px-1.5 short:text-[12.5px] lg:h-[min(52px,calc((100dvh-200px)/10-6px))] lg:gap-2.5 lg:px-2.5 lg:text-[16px]" :class="tab === t.id ? 'bg-pick font-semibold text-ink' : 'bg-edge/50 hover:bg-well-2'" @click="open(t.id)"><kbd v-if="pc" class="w-3 text-[13px] opacity-60">{{ (i + 1) % 10 }}</kbd><img :src="itemPicture(t.icon)" alt="" class="size-7 shrink-0 object-contain lg:size-[min(36px,4.6dvh)]"><span class="min-w-0 truncate leading-tight thin:w-full thin:text-center">{{ t.name }}</span></button></div>
      <!-- Buyumlar: faqat rasm, nom va narx -->
      <div ref="box" class="bar grid min-h-0 flex-1 grid-cols-4 content-start gap-1.5 overflow-y-auto p-0.75 lg:gap-2.5"><button v-for="(r, i) in rows" :key="r.i.id" type="button" :data-i="r.i.id" :aria-pressed="sel === r.i.id && mine < 0" :aria-label="`${r.i.name}, ${r.pay} oltin`" class="katak" :class="[sel === r.i.id && mine < 0 && 'bor', r.no && 'yoq']" @click="look(r.i.id)" @dblclick="!r.no && buy(r.i.id)" @contextmenu.prevent="r.no ? look(r.i.id) : buy(r.i.id)">
        <kbd v-if="pc && KEYS[i]">{{ KEYS[i] }}</kbd><img :src="itemPicture(r.i.icon)" alt="" draggable="false"><Check v-if="r.have" :size="19" class="absolute top-1.5 right-1.5 rounded-full bg-sun p-0.5 text-ink" aria-label="Sizda bor" /><b v-else-if="r.i.use && now.stock[r.i.use]" class="absolute top-1.5 right-2 text-[15px] leading-none outlined tabular-nums">{{ now.stock[r.i.use] }}</b><Star v-else-if="star(r.i.id)" :size="16" fill="currentColor" class="absolute top-1.5 right-1.5 text-gold" aria-label="Tavsiya" />
        <span class="nom">{{ r.i.name }}</span><span class="flex items-center justify-center gap-1 text-[14px] leading-none font-semibold tabular-nums lg:text-[17px]" :class="r.no === 'gold' ? 'text-soft' : 'text-gold'"><GIcon i="coin" :size="14" class="text-current!" />{{ r.pay }}</span></button></div>
      <!-- Tanlangan buyum: nima beradi va nimadan yasaladi -->
      <div v-if="d && cur" class="flex max-h-[46%] shrink-0 flex-col rounded-2xl bg-edge/55 p-3 text-[14px] leading-snug short:max-h-none short:w-72 lg:max-h-none lg:w-104 lg:p-5 lg:text-[16px]">
        <div class="bar min-h-0 space-y-2.5 overflow-y-auto lg:space-y-4">
          <div class="flex items-center gap-3"><img :src="itemPicture(d.icon)" alt="" class="size-14 shrink-0 object-contain lg:size-20"><div class="min-w-0"><b class="block text-[18px] leading-tight lg:text-[22px]">{{ d.name }}</b><p class="text-sun"><span v-for="[k, v] in stats" :key="k" class="mr-2.5 inline-block"><span class="text-soft">{{ ISTATS[k].name }}</span> <b class="tabular-nums">+{{ v }}{{ ISTATS[k].unit }}</b></span></p></div></div>
          <div v-if="parts.length"><p class="mb-1 flex justify-between text-soft"><span>Nimadan yasaladi</span><span class="tabular-nums">{{ `Jami ${full}` }}</span></p><div class="flex flex-wrap items-start gap-x-1 gap-y-2"><template v-for="(x, i) in parts" :key="i"><Plus v-if="i" :size="16" class="mt-5 text-soft" aria-hidden="true" /><button type="button" class="w-17 text-center text-[12px] leading-tight lg:w-20 lg:text-[13px]" :aria-label="x.name" @click="jump(x.id)"><span class="relative mx-auto grid size-13 place-items-center rounded-xl bg-edge hover:bg-well-2" :class="x.have && 'ring-2 ring-sun'"><img :src="itemPicture(x.icon)" alt="" class="size-11 object-contain"><Check v-if="x.have" :size="17" class="absolute -top-1 -right-1 rounded-full bg-sun p-0.5 text-ink" aria-hidden="true" /></span><span class="mt-0.5 line-clamp-2">{{ x.name }}</span><b class="tabular-nums" :class="x.have ? 'text-sun' : 'text-gold'">{{ x.have ? 'Sizda bor' : x.price }}</b></button></template>
            <template v-if="d.price"><Plus :size="16" class="mt-5 text-soft" aria-hidden="true" /><div class="w-17 text-center text-[12px] leading-tight lg:w-20 lg:text-[13px]"><span class="mx-auto grid size-13 place-items-center rounded-xl bg-edge"><GIcon i="hammer" :size="26" /></span><span class="mt-0.5 block">Yig‘ish haqi</span><b class="text-gold tabular-nums">{{ d.price }}</b></div></template></div></div>
          <p v-if="d.use">{{ USES[d.use].text }}.<template v-if="USES[d.use].max > 1"> Bir vaqtda {{ USES[d.use].max }} tagacha.</template></p>
          <p v-if="d.act" class="rounded-xl bg-edge/70 px-3 py-2"><b class="block text-sun">{{ ACTS[d.act].name }}<span class="font-normal text-soft">{{ ACTS[d.act].cd ? ` bosiladi, ${ACTS[d.act].cd} s` : '' }}</span></b>{{ ACTS[d.act].text }}</p>
          <p v-if="d.own" class="rounded-xl bg-edge/70 px-3 py-2"><b class="block text-sun">{{ d.own.name }}</b>{{ d.own.text }}</p>
          <p v-if="d.prop" class="rounded-xl bg-edge/70 px-3 py-2"><b class="block text-sun">{{ PROPS[d.prop].name }}<span class="font-normal text-soft">{{ PROPS[d.prop].cd ? ` o‘zi ishlaydi, ${PROPS[d.prop].cd} s` : ' o‘zi ishlaydi' }}</span></b>{{ PROPS[d.prop].text }}</p>
          <div v-if="into.length && !d.use"><p class="mb-1 text-soft">Bundan chiqadi</p><div class="flex flex-wrap gap-1.5"><button v-for="x in into" :key="x.id" type="button" class="flex items-center gap-1.5 rounded-xl bg-edge py-0.5 pr-2.5 pl-1 text-[13px] hover:bg-well-2" @click="jump(x.id)"><img :src="itemPicture(x.icon)" alt="" class="size-9 object-contain">{{ x.name }}</button></div></div>
        </div>
        <div class="mt-2.5 flex shrink-0 gap-2 lg:mt-auto lg:pt-4"><UiButton v-if="mine >= 0" class="flex-1" @click="sell">Sotish<GIcon i="coin" :size="18" />{{ sellPrice(lib, d.id) }}</UiButton><template v-else><UiButton kind="play" class="min-w-0 flex-1 px-2! short:h-11!" :disabled="!!cur.no" @click="buy(d.id)">{{ cur.no === 'gold' ? 'Olish' : cur.word }}<GIcon i="coin" :size="18" />{{ cur.pay }}</UiButton><UiButton v-if="cur.no === 'gold' && !d.use" class="px-0!" :icon="Target" :kind="goal === d.id ? 'main' : 'soft'" :label="goal === d.id ? 'Maqsaddan olish' : 'Maqsad qilish: qismlari o‘zi tavsiya qilinadi'" @click="emit('goal', goal === d.id ? '' : d.id)" /></template></div>
        <p v-if="mine < 0 && why && (cur.no || trip || pc)" class="mt-1 shrink-0 text-[13px] leading-tight text-soft">{{ why }}</p>
      </div>
    </div>
    <!-- Sumka -->
    <footer class="flex shrink-0 items-center gap-3 px-3 pt-2 pb-3 short:pb-2 lg:px-6 lg:pb-4"><p v-if="pc" class="flex flex-1 gap-5 text-[14px] text-soft"><span><kbd class="tugma">1–0</kbd> bo‘lim</span><span><kbd class="tugma">Q–V</kbd> ko‘rish, yana bossangiz olish</span><span><kbd class="tugma">B</kbd> yopish</span></p>
      <div class="flex flex-1 items-center gap-1 short:max-w-90 short:flex-none short:w-72 short:ml-auto lg:w-104 lg:flex-none" role="group" aria-label="Sumkangiz, sotish uchun bosing"><button v-for="i in BAG" :key="i" type="button" class="h-11 min-w-0 flex-1 rounded-xl lg:h-15" :class="mine === i - 1 ? 'bg-pick' : 'bg-edge/60 hover:bg-well-2'" :disabled="!now.bag[i - 1]" :aria-label="lib.get(now.bag[i - 1])?.name ?? 'Bo‘sh joy'" :title="now.bag[i - 1] && `${lib.get(now.bag[i - 1])?.name}: bosib soting`" @click="own(i - 1)"><img v-if="now.bag[i - 1]" :src="itemPicture(lib.get(now.bag[i - 1])?.icon ?? '')" alt="" class="size-full object-contain p-0.5"></button></div>
    </footer>
  </section>
</template>
<style scoped>
.katak { position: relative; display: flex; flex-direction: column; align-items: center; gap: 4px; min-width: 0; padding: 8px 4px 9px; border-radius: 16px; background: rgb(12 17 14 / .5); text-align: center; }
.katak:hover, .katak.hov { background: var(--color-well-2); }
.katak.bor { background: var(--color-well-2); box-shadow: 0 0 0 2.5px var(--color-sun); }
.katak img { width: min(100%, 58px); aspect-ratio: 1; object-fit: contain; }
.katak.yoq img { opacity: .5; }
.katak kbd { position: absolute; top: 8px; left: 10px; font: 600 15px/1 var(--font-sans); opacity: .7; }
.nom { display: -webkit-box; width: 100%; height: 2.3em; overflow: hidden; -webkit-box-orient: vertical; -webkit-line-clamp: 2; font-size: 12.5px; line-height: 1.15; }
.tugma { display: inline-block; margin-right: 5px; padding: 2px 7px; border-radius: 7px; background: rgb(12 17 14 / .6); font: 600 13px/1.3 var(--font-sans); color: var(--color-pale); }
@media (min-width: 64rem) { .katak { gap: 6px; padding: 14px 8px 13px; } .katak img { width: clamp(64px, 11vh, 104px); } .nom { height: 2.3em; font-size: 15px; } }
@media (orientation: landscape) and (max-height: 520px) { .katak { padding: 5px 3px 6px; gap: 2px; } .katak img { width: 42px; } .nom { height: 1.2em; -webkit-line-clamp: 1; font-size: 11.5px; } }
</style>
