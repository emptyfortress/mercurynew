<script setup lang="ts">
import { computed } from 'vue'
import type { QTableColumn } from 'quasar'

type DatasetRow = Record<string, string> & { id: string }

const props = defineProps<{
	withExpenses: boolean
	highlightChanges: boolean
}>()

const baseColumns: QTableColumn<DatasetRow>[] = [
	{ name: 'employee', label: 'Сотрудник', field: 'employee', align: 'left' },
	{ name: 'city', label: 'Город', field: 'city', align: 'left' },
	{ name: 'start', label: 'Дата начала', field: 'start', align: 'left' },
	{ name: 'end', label: 'Дата окончания', field: 'end', align: 'left' },
	{ name: 'status', label: 'Статус', field: 'status', align: 'left' },
]

const columns = computed<QTableColumn<DatasetRow>[]>(() => {
	if (!props.withExpenses) return baseColumns
	const mark = props.highlightChanges ? 'assistant2-dataset__new' : ''
	return [
		...baseColumns,
		{
			name: 'advance',
			label: 'Аванс',
			field: 'advance',
			align: 'left',
			classes: mark,
			headerClasses: mark,
		},
	]
})

const rows = computed<DatasetRow[]>(() => {
	const sample: DatasetRow[] = [
		{
			id: 'trip-1', employee: 'Анна Смирнова', city: 'Казань',
			start: '07.12.2026', end: '09.12.2026', status: 'Черновик',
		},
		{
			id: 'trip-2', employee: 'Илья Волков', city: 'Пермь',
			start: '10.12.2026', end: '12.12.2026', status: 'На согласовании',
		},
		{
			id: 'trip-3', employee: 'Мария Белова', city: 'Самара',
			start: '14.12.2026', end: '16.12.2026', status: 'На доработке',
		},
		{
			id: 'trip-4', employee: 'Артём Орлов', city: 'Тула',
			start: '17.12.2026', end: '18.12.2026', status: 'Согласована',
		},
	]
	if (!props.withExpenses) return sample
	const advances = ['18 000', '12 000', '9 500', '21 000']
	return sample.map((row, index) => ({ ...row, advance: advances[index] }))
})
</script>

<template lang="pug">
section
	h3.text-h6.q-mt-none.q-mb-sm Реестр
	q-table(
		:rows='rows'
		:columns='columns'
		row-key='id'
		:rows-per-page-options='[0]'
		flat bordered dense hide-bottom
	)
</template>

<style scoped lang="scss">
:deep(.assistant2-dataset__new) {
	background: color-mix(in srgb, var(--green) 18%, white);
}
</style>
