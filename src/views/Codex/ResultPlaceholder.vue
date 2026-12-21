<script setup lang="ts">
import { computed } from 'vue'
import { useTitle } from '@vueuse/core'

const props = defineProps<{ title: string }>()
useTitle(computed(() => props.title))
</script>

<template lang="pug">
q-page.q-pa-lg
	h1.result-title {{ title }}
	p Страница-заглушка
</template>

<style scoped lang="scss">
.result-title {
	margin: 0 0 12px;
	font-size: 1.5rem;
	line-height: 1.3;
}
</style>
