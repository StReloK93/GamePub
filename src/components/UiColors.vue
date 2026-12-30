<script setup lang="ts">
import { Pipette } from '@lucide/vue'
defineProps<{ label: string; swatches: string[] }>()
const m = defineModel<string>({ required: true })
</script>
<template>
  <fieldset>
    <legend class="mb-1.5 text-[16px]">{{ label }}</legend>
    <div class="flex flex-wrap gap-2">
      <button v-for="c in swatches" :key="c" type="button" class="size-10 rounded-sm border border-rim shadow-[inset_0_0_0_1px_#0a0908]" :class="m === c && 'outline-2 outline-offset-2 outline-sun'" :style="{ background: c }" :aria-label="label + ' ' + c" :aria-pressed="m === c" @click="m = c" />
      <label class="relative grid size-10 place-items-center rounded-sm border border-rim bg-well" :class="!swatches.includes(m) && 'outline-2 outline-offset-2 outline-sun'" :style="!swatches.includes(m) ? { background: m } : {}" title="Boshqa rang">
        <Pipette :size="18" aria-hidden="true" /><input v-model="m" type="color" class="absolute inset-0 size-full cursor-pointer opacity-0" :aria-label="label + ': boshqa rang'">
      </label>
    </div>
  </fieldset>
</template>
