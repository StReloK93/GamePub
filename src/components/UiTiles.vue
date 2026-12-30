<script setup lang="ts" generic="T extends string | number">
/** Rasmli tanlov: so‘z o‘rniga natijaning o‘zi ko‘rinadi. */
defineProps<{ items: { id: T; name: string; img?: string }[]; big?: boolean }>()
const m = defineModel<T>({ required: true })
</script>
<template>
  <div class="grid gap-2" :class="big ? 'grid-cols-[repeat(auto-fill,minmax(6rem,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(4.9rem,1fr))]'">
    <button v-for="i in items" :key="i.id" type="button" :aria-pressed="m === i.id" class="overflow-hidden pb-1 text-center text-[13px] leading-tight" :class="m === i.id ? 'slot-on font-semibold' : 'slot hover:bg-well-2'" @click="m = i.id">
      <span class="block aspect-square"><img v-if="i.img" :src="i.img" alt="" class="size-full object-contain" draggable="false"></span>{{ i.name }}
    </button>
  </div>
</template>
