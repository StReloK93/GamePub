<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { stage } from '../engine/stage'
const el = ref<HTMLElement>()
onMounted(() => stage.mount(el.value!))
onBeforeUnmount(() => stage.unmount(el.value!))
</script>
<template><div ref="el" class="sahna overflow-hidden"><p v-if="stage.failed" class="absolute inset-0 grid place-items-center p-8 text-center">{{ stage.failed }}</p></div></template>
