<script setup lang="ts">
import { ref, watch } from 'vue'
import { uid } from 'quasar'
import type { QTableColumn } from 'quasar'

type DatasetRow = Record<string, string> & { id: string }

const emit = defineEmits<{ datasetReady: [ready: boolean] }>()
const columns = ref<QTableColumn<DatasetRow>[]>([])
const rows = ref<DatasetRow[]>([])

watch(
	() => rows.value.length > 0,
	(ready) => emit('datasetReady', ready),
	{ immediate: true }
)

const sampleColumns: QTableColumn<DatasetRow>[] = [
	{ name: 'employee', label: 'Сотрудник', field: 'employee', align: 'left' },
	{ name: 'city', label: 'Город', field: 'city', align: 'left' },
	{ name: 'start', label: 'Дата начала', field: 'start', align: 'left' },
	{ name: 'end', label: 'Дата окончания', field: 'end', align: 'left' },
	{ name: 'status', label: 'Статус', field: 'status', align: 'left' },
]

function createDataset() {
	columns.value = [...sampleColumns]
	rows.value = [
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
}

function addRow() {
	const cells = Object.fromEntries(columns.value.map(({ name }) => [name, '']))
	rows.value.push({ ...cells, id: uid() })
}

function addColumn() {
	const number = columns.value.length - sampleColumns.length + 1
	const name = `column-${number}`
	columns.value.push({ name, label: `Колонка ${number}`, field: name, align: 'left' })
	for (const row of rows.value) row[name] = ''
}

function clearDataset() {
	rows.value = []
	columns.value = []
}
</script>

<template lang="pug">
div
	q-btn(
		v-if='!columns.length'
		unelevated no-caps color='primary' label='Создать тестовый датасет'
		@click='createDataset'
	)
	template(v-else='')
		q-table(
			:rows='rows'
			:columns='columns'
			row-key='id'
			:rows-per-page-options='[0]'
			flat bordered dense hide-bottom
		)
			template(v-slot:body='table')
				q-tr(:props='table')
					q-td.assistant-dataset__cell(
						v-for='column in table.cols' :key='column.name' :props='table'
					)
						q-input(
							v-model='table.row[column.name]'
							:title='column.label'
							dense borderless
						)
		.row.justify-start.q-gutter-sm.q-mt-sm
			q-btn(flat no-caps color='primary' label='Добавить строку' @click='addRow')
			q-btn(flat no-caps color='primary' label='Добавить колонку' @click='addColumn')
			q-btn(flat no-caps color='primary' label='Очистить' @click='clearDataset')
</template>

<style scoped lang="scss">
.assistant-dataset__cell {
	min-width: 8rem;
}
</style>
