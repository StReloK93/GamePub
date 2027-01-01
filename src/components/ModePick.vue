<script setup lang="ts">
/** Rejim, jamoa kattaligi va qiyinlik tanlovi: yakka o‘yinda ham, xonada ham shu. */
import { computed } from 'vue'
import { DIFFS, modesOf, versus } from '../domain/launch'
import { useStudio } from '../stores/studio'
const p = defineProps<{ friends?: boolean }>(), s = useStudio()
// Do‘stlar bilan har kimning o‘z qahramoni bor, faqat minora quriladigan rejim ularga to‘g‘ri kelmaydi
const modes = computed(() => modesOf(s.game).filter(m => !p.friends || m.id !== 'towers')), vs = computed(() => !!versus(s.game)), size = computed(() => s.choice.size || 5)
</script>
<template>
  <section v-if="modes.length > 1" class="tanlov"><h3>Qanday o‘ynaysiz?</h3>
    <div class="grid gap-1.5" :class="modes.length === 2 ? 'grid-cols-2' : 'sm:grid-cols-3'"><button v-for="m in modes" :key="m.id" type="button" :aria-pressed="s.choice.mode === m.id" :class="s.choice.mode === m.id ? 'slot-on' : 'slot hover:bg-well-2'" @click="s.choose({ mode: m.id })"><b>{{ m.name }}</b><small>{{ m.text }}</small></button></div>
  </section>
  <section v-if="vs" class="tanlov"><h3>Jamoalar</h3>
    <div class="grid grid-cols-5 gap-1.5"><button v-for="k in 5" :key="k" type="button" :aria-pressed="size === k" :class="size === k ? 'slot-on' : 'slot hover:bg-well-2'" @click="s.choose({ size: k })"><b class="tabular-nums">{{ k }}×{{ k }}</b></button></div>
    <p class="mt-1.5 text-[13px] text-soft">{{ size === 1 ? 'Raqib tomonda bitta bot' : friends ? 'Bo‘sh o‘rinlarni botlar egallaydi' : `Sizga ${size - 1} ta bot yordam beradi, raqibda ${size} ta bot` }}</p>
  </section>
  <section class="tanlov"><h3>Qiyinligi</h3>
    <div class="grid grid-cols-4 gap-1.5"><button v-for="(d, i) in DIFFS" :key="d.name" type="button" :aria-pressed="s.choice.diff === i" :title="d.text" :class="s.choice.diff === i ? 'slot-on' : 'slot hover:bg-well-2'" @click="s.choose({ diff: i })"><b>{{ d.name }}</b></button></div>
  </section>
</template>
