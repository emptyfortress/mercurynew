<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { copyToClipboard, useQuasar } from 'quasar'

const props = defineProps<{ value?: string; truncate?: boolean }>()
const $q = useQuasar()
const copied = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

async function copy() {
	if (!props.value) return

	try {
		await copyToClipboard(props.value)
		copied.value = true
		clearTimeout(timer)
		timer = setTimeout(() => { copied.value = false }, 1500)
	} catch {
		$q.notify({ type: 'negative', message: 'Не удалось скопировать значение' })
	}
}

onBeforeUnmount(() => clearTimeout(timer))
</script>

<template lang="pug">
.yuzdo-cell-value(:class="{ 'yuzdo-cell-value--copied': copied }")
	.yuzdo-cell-content(:class="{ ellipsis: truncate }")
		slot
			span(:title="value") {{ value || '—' }}
	q-btn.yuzdo-copy(
		v-if="value",
		flat round dense size="sm",
		:icon="copied ? 'mdi-check' : 'mdi-content-copy'",
		:color="copied ? 'positive' : 'primary'",
		:title="copied ? 'Скопировано' : 'Копировать'",
		@click.stop="copy"
	)
</template>

<style scoped lang="scss">
.yuzdo-cell-value {
	display: flex;
	align-items: center;
	gap: 0.125rem;
	min-width: 0;
}

.yuzdo-cell-content {
	min-width: 0;
}

.yuzdo-cell-content:not(.ellipsis) {
	white-space: normal;
	overflow-wrap: anywhere;
}

.yuzdo-copy {
	flex: none;
}

@media (hover: hover) and (pointer: fine) {
	.yuzdo-copy {
		opacity: 0;
	}

	td:hover .yuzdo-copy,
	.yuzdo-cell-value:focus-within .yuzdo-copy,
	.yuzdo-cell-value--copied .yuzdo-copy {
		opacity: 1;
	}
}
</style>
