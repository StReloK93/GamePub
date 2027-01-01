<script setup lang="ts">
/** Tanlangan personaj yoki buyumni ochiq o‘yinga bir bosishda qo‘shadi: Qoidalar sahifasiga o‘tish shart emas. */
import { Check, MapPinned } from '@lucide/vue'
import { computed } from 'vue'
import type { AssetKind } from '../domain/types'
import { useStudio } from '../stores/studio'
import UiButton from './UiButton.vue'
const p = defineProps<{ id: string; kind: 'char' | AssetKind }>(), s = useStudio()
const roles = computed(() => s.rolesFor(p.kind))
</script>
<template>
  <div v-if="roles.length || !['char', 'tower', 'castle'].includes(kind)" class="rounded-2xl bg-edge/50 p-2.5 pl-3">
    <div class="flex flex-wrap items-center gap-1.5"><p class="mr-1 text-[15px] text-soft">Shu kartada vazifasi:</p>
      <button v-for="r in roles" :key="r.block.id + r.k" type="button" :aria-pressed="s.hasRole(r, id)" class="display flex h-11 items-center gap-1.5 px-3.5 text-[15px]" :class="s.hasRole(r, id) ? 'slot-on' : 'slot hover:bg-well-2'" @click="s.setRole(r, id)"><Check v-if="s.hasRole(r, id)" :size="18" aria-hidden="true" />{{ r.name }}</button>
      <UiButton v-if="!['char', 'tower', 'castle'].includes(kind)" small :icon="MapPinned" @click="s.placeOnMap(id)">Xaritaga qo‘yish</UiButton>
    </div>
  </div>
</template>
