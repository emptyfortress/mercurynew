<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { copyToClipboard, useQuasar } from 'quasar'

const props = defineProps<{ value?: string; truncate?: boolean | 'middle' }>()
const $q = useQuasar()
const copied = ref(false)
const middleValue = ref<HTMLElement | null>(null)
const fullValue = ref<HTMLElement | null>(null)
const middleOverflow = ref(false)
const valueParts = computed(() => {
	const characters = Array.from(props.value ?? '')
	const middle = Math.ceil(characters.length / 2)
	return [characters.slice(0, middle).join(''), characters.slice(middle).join('')]
})
let timer: ReturnType<typeof setTimeout> | undefined

watch([middleValue, fullValue], ([container, text], _, onCleanup) => {
	if (!container || !text) return

	const updateOverflow = () => {
		const availableWidth = container.getBoundingClientRect().width
		middleOverflow.value = text.getBoundingClientRect().width > availableWidth
	}
	const observer = new ResizeObserver(updateOverflow)
	observer.observe(container)
	observer.observe(text)
	updateOverflow()
	onCleanup(() => observer.disconnect())
})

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
	.yuzdo-cell-content(
		:class="{ ellipsis: truncate === true, 'yuzdo-cell-content--middle': truncate === 'middle' }",
		:title="truncate === 'middle' ? value : undefined"
	)
		slot
			span.yuzdo-cell-middle(
				v-if="truncate === 'middle' && value",
				ref="middleValue"
			)
				span.yuzdo-cell-measure(ref="fullValue", aria-hidden="true") {{ value }}
				span.yuzdo-cell-start {{ valueParts[0] }}
				span.yuzdo-cell-ellipsis(v-if="middleOverflow") …
				span.yuzdo-cell-end
					bdi(dir="ltr") {{ valueParts[1] }}
			span(v-else, :title="value") {{ value || '—' }}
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

.yuzdo-cell-content--middle {
	flex: 1 1 auto;

	// Give auto-layout tables a breakable sizing copy of the value.
	&::before {
		content: attr(title);
		display: block;
		height: 0;
		overflow: hidden;
		visibility: hidden;
	}
}

.yuzdo-cell-middle {
	position: relative;
	display: flex;
	overflow: hidden;
	white-space: nowrap;
	contain: inline-size;
}

.yuzdo-cell-measure {
	position: absolute;
	inset-inline-start: 0;
	width: max-content;
	visibility: hidden;
}

.yuzdo-cell-ellipsis {
	flex: none;
	margin-inline: 4px;
	padding-inline: 4px;
	border-radius: 4px;
	background-color: color-mix(in srgb, currentColor 12%, transparent);
}

.yuzdo-cell-start,
.yuzdo-cell-end {
	min-width: 0;
	overflow: hidden;
}

.yuzdo-cell-end {
	direction: rtl;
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
