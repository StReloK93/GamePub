<script setup lang="ts" generic="T extends string">
/** Bir qatorli tanlov: chapda nomi, o‘ngda yonma-yon tugmalar. */
defineProps<{ label: string; of: readonly { id: T; name: string; text?: string; lang?: string }[]; modelValue: T }>()
defineEmits<{ 'update:modelValue': [v: T] }>()
</script>
<template>
  <div class="flex min-h-10 items-center gap-3"><span class="w-22 shrink-0 text-[15px] leading-tight text-soft">{{ label }}</span>
    <div class="flex min-w-0 flex-1 rounded-xl bg-edge/50 p-0.75" role="group" :aria-label="label"><button v-for="o in of" :key="o.id" type="button" :lang="o.lang" :title="o.text" :aria-pressed="modelValue === o.id" class="h-9 min-w-0 flex-1 truncate rounded-[10px] px-1.5 text-[14px] font-medium" :class="modelValue === o.id ? 'bg-pick text-ink' : 'text-soft hover:text-pale'" @click="$emit('update:modelValue', o.id)">{{ o.name }}</button></div></div>
</template>
