<script setup lang="ts">
import { useQuasar, type QTableColumn } from 'quasar'
import { computed, reactive } from 'vue'
import { diadocServices, useYuzdoServices } from '@/stores/yuzdoServices'
import YuzdoCellValue from './YuzdoCellValue.vue'
import YuzdoDirectoryCell from './YuzdoDirectoryCell.vue'

type DiadocService = (typeof diadocServices)[number]

const props = defineProps<{ connectionId: string; readOnly: boolean }>()
const $q = useQuasar()
const assignments = useYuzdoServices().getAssignments(props.connectionId)
const drafts = reactive(new Map<string, string>())
const dirty = computed(() => drafts.size > 0)
const dataColumns: QTableColumn[] = [
	{ name: 'service', label: 'Сервис', field: 'label', align: 'left' },
	{ name: 'component', label: 'Компонент', field: 'componentId', align: 'left' },
	{ name: 'assembly', label: 'Сборка', field: 'assembly', align: 'left' },
]
const actionsColumn: QTableColumn = {
	name: 'actions', label: '', field: 'id', align: 'right', headerStyle: 'width: 5rem',
}
const columns = computed(() => props.readOnly ? dataColumns : [...dataColumns, actionsColumn])
const rows = computed(() => diadocServices.map((service) => {
	const componentId = drafts.get(service.id) ?? assignments[service.id] ?? null
	return {
		...service,
		componentId,
		assembly: service.components.find(({ id }) => id === componentId)?.assembly,
		changed: drafts.has(service.id),
	}
}))

function chooseComponent(service: DiadocService, componentId: string | null) {
	if (props.readOnly || !componentId || !service.components.some(({ id }) => id === componentId)) {
		return
	}

	if (componentId === assignments[service.id]) drafts.delete(service.id)
	else drafts.set(service.id, componentId)
}

function apply(serviceId: string) {
	const componentId = drafts.get(serviceId)
	if (props.readOnly || !componentId) return

	assignments[serviceId] = componentId
	drafts.delete(serviceId)
	$q.notify({ message: 'Компонент назначен', icon: 'mdi-check' })
}

function discardChanges() {
	drafts.clear()
}

defineExpose({ dirty, discardChanges })
</script>

<template lang="pug">
section.q-pt-md
	q-table.yuzdo-services-table(
		flat bordered dense separator="cell",
		:rows="rows",
		:columns="columns",
		row-key="id",
		:rows-per-page-options="[0]",
		hide-bottom
	)
		template(#body="scope")
			q-tr(:props="scope", :class="{ 'bg-blue-1': scope.row.changed }")
				q-td(key="service", :props="scope")
					YuzdoCellValue(:value="scope.row.label")
				q-td(key="component", :props="scope")
					YuzdoDirectoryCell(
						:model-value="scope.row.componentId",
						:options="scope.row.components",
						prompt="Выбрать компонент",
						search-placeholder="Поиск по классу или сборке",
						:clearable="false",
						:read-only="readOnly",
						@update:model-value="chooseComponent(scope.row, $event)"
					)
				q-td(key="assembly", :props="scope")
					YuzdoCellValue(:value="scope.row.assembly", truncate)
				q-td(v-if="!readOnly", key="actions", :props="scope")
					.row.justify-end.no-wrap(v-if="scope.row.changed")
						q-btn(
							flat round dense color="positive",
							icon="mdi-check",
							title="Применить",
							@click="apply(scope.row.id)"
						)
						q-btn(
							flat round dense color="primary",
							icon="mdi-close",
							title="Отмена",
							@click="drafts.delete(scope.row.id)"
						)
</template>

<style scoped lang="scss">
.yuzdo-services-table :deep(.q-table) {
	min-width: 38rem;
	table-layout: fixed;
}
</style>
