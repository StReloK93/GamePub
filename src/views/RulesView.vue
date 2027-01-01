<script setup lang="ts">
import { ArrowRight, CircleCheck, Plus, Trash2, TriangleAlert } from '@lucide/vue'
import { computed, ref } from 'vue'
import GIcon, { BLOCK_ICON } from '../components/GIcon.vue'
import RuleSlot from '../components/RuleSlot.vue'
import UiButton from '../components/UiButton.vue'
import UiModal from '../components/UiModal.vue'
import { BLOCKS, GROUPS, type Problem } from '../domain/blocks'
import type { Block, BlockType } from '../domain/types'
import { useStudio } from '../stores/studio'
const s = useStudio(), adding = ref(false)
const COLOR = { who: 'var(--color-who)', what: 'var(--color-what)', end: 'var(--color-end)' }
const groups = computed(() => GROUPS.map(g => ({ ...g, color: COLOR[g.id], blocks: s.game.blocks.filter(b => BLOCKS[b.type].group === g.id) })))
const types = Object.keys(BLOCKS) as BlockType[], used = (t: BlockType) => !BLOCKS[t].many && s.game.blocks.some(b => b.type === t)
function remove(b: Block) { const g = s.game, i = g.blocks.indexOf(b); g.blocks.splice(i, 1); s.say(`${BLOCKS[b.type].name} bloki olib tashlandi`, { text: 'Qaytarish', run: () => { g.blocks.splice(i, 0, b) } }) }
function add(t: BlockType) { s.addBlock(t); adding.value = false; s.say(`${BLOCKS[t].name} bloki qo‘shildi`) }
function fix(p: Problem) { if (p.fix === 'map') s.go('map'); else if (p.block) document.getElementById('b-' + p.block)?.scrollIntoView({ behavior: 'smooth', block: 'center' }); else add(p.fix) }
</script>
<template>
  <div class="bar h-full overflow-y-auto">
    <div class="mx-auto max-w-4xl px-4 pt-5 pb-10 lg:pt-8 short:pt-3">
      <div class="flex flex-wrap items-end justify-between gap-3"><div><h1 class="text-[32px] leading-tight lg:text-[40px] short:text-[24px]">O‘yin qoidalari</h1><p class="mt-1 text-soft">Gaplarni o‘qing, rangli so‘zlarni bosib o‘zgartiring.</p></div><UiButton kind="main" :icon="Plus" @click="adding = true">Blok qo‘shish</UiButton></div>
      <section v-if="s.issues.length" class="slot mt-5 bg-anor! p-4" aria-label="Kamchiliklar">
        <h2 class="flex items-center gap-2 font-semibold"><TriangleAlert :size="20" aria-hidden="true" />O‘ynashdan oldin tuzating</h2>
        <ul class="mt-2 space-y-1"><li v-for="p in s.issues" :key="p.text" class="flex items-center justify-between gap-3"><span>{{ p.text }}</span><UiButton small @click="fix(p)">{{ p.fix === 'map' ? 'Xaritaga o‘tish' : p.block ? 'Ko‘rsatish' : BLOCKS[p.fix].name + ' qo‘shish' }}</UiButton></li></ul>
      </section>
      <p v-else class="mt-5 flex items-center gap-2 text-end"><CircleCheck :size="20" aria-hidden="true" /><span class="font-medium">Hammasi joyida, o‘ynasa bo‘ladi.</span></p>

      <section v-for="g in groups" :key="g.id" class="mt-7">
        <h2 class="text-[26px]" :style="{ color: g.color }">{{ g.name }}</h2>
        <p v-if="!g.blocks.length" class="mt-2 text-soft">{{ g.ask }} Hali blok yo‘q.</p>
        <article v-for="b in g.blocks" :id="'b-' + b.id" :key="b.id" class="mt-2.5 flex overflow-hidden slot">
          <!-- Belgi rangi guruhni bildiradi -->
          <div class="shrink-0 pt-3.5 pl-3.5" :style="{ color: g.color }" aria-hidden="true"><GIcon :i="BLOCK_ICON[b.type]" disc :size="44" class="bg-well-2!" /></div>
          <div class="min-w-0 flex-1 py-3 pl-4"><h3 class="text-[21px]">{{ BLOCKS[b.type].name }}</h3>
            <p class="mt-1 text-[17px] leading-[2.75]"><template v-for="(q, i) in BLOCKS[b.type].say(b.p)" :key="i + (typeof q === 'string' ? q : q.k)"><template v-if="typeof q === 'string'">{{ /^[.,:]/.test(q) || !i ? '' : ' ' }}{{ q }}{{ ' ' }}</template><RuleSlot v-else v-model="b.p[q.k]" :slot_="q" :color="g.color" /></template></p></div>
          <UiButton kind="ghost" class="m-1.5" :icon="Trash2" :label="BLOCKS[b.type].name + ' blokini olib tashlash'" @click="remove(b)" />
        </article>
      </section>
      <UiButton v-if="!s.issues.length" kind="play" big class="mt-8" @click="s.play()">O‘ynab ko‘rish<ArrowRight :size="20" aria-hidden="true" /></UiButton>
    </div>
    <UiModal v-if="adding" title="Qanday blok qo‘shamiz?" wide @close="adding = false">
      <template v-for="g in GROUPS" :key="g.id"><h3 class="mt-4 mb-2 text-xl" :style="{ color: COLOR[g.id] }">{{ g.name }}</h3>
        <div class="grid gap-2 sm:grid-cols-2"><button v-for="t in types.filter(t => BLOCKS[t].group === g.id)" :key="t" type="button" :disabled="used(t)" class="slot flex items-center gap-3 px-3 py-2.5 text-left enabled:hover:bg-well-2" @click="add(t)"><GIcon :i="BLOCK_ICON[t]" disc :size="46" class="bg-well-2!" :style="{ color: COLOR[g.id] }" /><span><b class="display block text-lg">{{ BLOCKS[t].name }}</b><span class="text-[15px] text-soft">{{ used(t) ? 'Allaqachon qo‘shilgan' : BLOCKS[t].hint }}</span></span></button></div></template>
    </UiModal>
  </div>
</template>
