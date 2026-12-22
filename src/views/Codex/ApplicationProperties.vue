<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { date, useQuasar, type QTableProps } from 'quasar'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import MappingDialog from '@/components/MappingDialog.vue'
import { getAppPublicationStatusLabel } from '@/constants/appPublicationStatuses'
import ApplicationVersionActions from './ApplicationVersionActions.vue'
import {
	DEFAULT_APPLICATION_AUTHOR, buildVersionTree, type ApplicationVersion, type VersionedApplication,
} from './ApplicationVersions'

const props = defineProps<{
	application: VersionedApplication & { title: string; description?: string; updatedAt?: number }
}>()
const emit = defineEmits<{
	createVersion: [number: number]
	deleteVersion: [number: number]
	deleteApplication: []
}>()
const $q = useQuasar()

const applicationFields = [
	{ key: 'title', caption: 'Название', label: 'Название приложения', placeholder: 'Указать название' },
	{
		key: 'description',
		caption: 'Описание',
		label: 'Описание приложения',
		placeholder: 'Добавить описание',
	},
] as const

const expanded = ref([props.application.activeVersion])
watch(
	[() => props.application.activeVersion, () => props.application.versions.length],
	([number, count], [previousNumber, previousCount]) => {
		if (number !== previousNumber && count !== previousCount) openVersion(number)
	}
)
const rows = computed(() => [...props.application.versions].reverse())
const selectedTreeVersion = ref(props.application.activeVersion)
const publicationDialogOpen = ref(false)
const publicationMappingOpen = ref(false)
let versionToPublish: number | undefined
let publicationDestination: number | undefined
const versionTree = computed(() => buildVersionTree(props.application.versions))
const selectedVersion = computed(() =>
	props.application.versions.find(version => version.number === selectedTreeVersion.value)
)
watch(selectedVersion, (version) => {
	if (!version) selectedTreeVersion.value = props.application.activeVersion
})
const columns: QTableProps['columns'] = [
	{ name: 'expand', label: '', field: 'number', align: 'left', headerStyle: 'width: 1px' },
	{ name: 'version', label: 'Версия', field: 'number', align: 'left' },
	{
		name: 'current',
		label: 'Текущая',
		field: 'number',
		align: 'center',
		headerStyle: 'width: 220px; min-width: 220px',
	},
	{ name: 'created', label: 'Создано', field: 'createdAt', align: 'left' },
	{ name: 'author', label: 'Автор', field: 'author', align: 'left' },
	{ name: 'modified', label: 'Изменено', field: 'updatedAt', align: 'left' },
	{ name: 'status', label: 'Статус', field: 'status', align: 'center' },
	{ name: 'actions', label: '', field: 'number', align: 'right', headerStyle: 'width: 1px' },
]

const formatDate = (timestamp?: number) => timestamp ? date.formatDate(timestamp, 'DD.MM.YY HH:mm') : '—'
const versionName = (version: ApplicationVersion) => version.label || `Версия ${version.number}`
const statusLabel = (version: ApplicationVersion) => getAppPublicationStatusLabel(version.status) ?? '—'
const validTitle = (value: string) => Boolean(value.trim())

function saveApplicationField(field: 'title' | 'description', text: string) {
	const value = field === 'title' ? text.trim() : text
	if (value === (props.application[field] ?? '')) return
	props.application[field] = value
	props.application.updatedAt = Date.now()
}

function saveVersionField(version: ApplicationVersion, field: 'label' | 'note', text: string) {
	version[field] = field === 'label' ? text.trim() : text
	version.updatedAt = Date.now()
	props.application.updatedAt = version.updatedAt
}

function openVersion(number: number) {
	props.application.activeVersion = number
	if (!expanded.value.includes(number)) expanded.value = [...expanded.value, number]
}

function setCurrentFromTree(tickedVersions: readonly number[]) {
	const selected = tickedVersions.find(number => number !== props.application.activeVersion)
	if (selected !== undefined) props.application.activeVersion = selected
}

function showPublicationDialog(number: number) {
	versionToPublish = number
	publicationDestination = undefined
	publicationDialogOpen.value = true
}

function choosePublicationDestination(destination: number) {
	publicationDestination = destination
}

function finishPublicationDialog() {
	if (publicationDestination === 1) completePublication(1)
	if (publicationDestination === 2) publicationMappingOpen.value = true
}

function completePublication(status: 1 | 2) {
	const versions = props.application.versions
	const version = versions.find(version => version.number === versionToPublish)
	if (!version || version.status !== 0) return

	if (status === 2) {
		const publishedVersion = versions.find(version => version.status === 2)
		if (publishedVersion) publishedVersion.status = 3
	}
	version.status = status
	$q.notify({
		icon: 'mdi-check-bold',
		color: 'positive',
		message: status === 1 ? 'Приложение передано на публикацию!' : 'Приложение опубликовано!',
		position: 'top',
	})
}
</script>

<template lang="pug">
section.application-properties
	header.application-properties__header.row.items-start
		.col
			dl.application-properties__details.q-ma-none
				template(v-for='field in applicationFields' :key='field.key')
					dt {{ field.caption }}:
					dd
						button.application-properties__value(
							type='button' :title='field.label'
							:class='{ "application-properties__title": field.key === "title" }'
						)
							| {{ application[field.key] || field.placeholder }}
							q-popup-edit(
								:model-value='application[field.key] ?? ""'
								:validate='field.key === "title" ? validTitle : undefined'
								auto-save fit v-slot='editor'
								@update:model-value='saveApplicationField(field.key, $event)'
							)
								q-input(
									v-model='editor.value' :label='field.label'
									:type='field.key === "description" ? "textarea" : "text"'
									:autogrow='field.key === "description"'
									dense autofocus
									@keydown.enter='field.key === "title" && !$event.isComposing && editor.set()'
									@keydown.ctrl.enter.prevent='editor.set()'
									@keydown.meta.enter.prevent='editor.set()'
								)
				dt Автор приложения:
				dd {{ application.author ?? DEFAULT_APPLICATION_AUTHOR }}
				dt Создано:
				dd {{ formatDate(application.createdAt) }}
		.col-auto.column.items-start.q-gutter-y-xs.q-ml-auto
			q-btn(
				flat no-caps color='primary' size='md'
				icon='mdi-archive-outline' label='Архивировать'
			)
			q-btn(
				flat no-caps color='negative' size='md'
				icon='mdi-delete-outline' label='Удалить приложение'
				@click='emit("deleteApplication")'
			)

	q-table.application-properties__versions.q-mt-xl(
		flat dense hide-bottom row-key='number'
		:rows='rows' :columns='columns' :pagination='{ rowsPerPage: 0 }'
		v-model:expanded='expanded'
	)
		template(v-slot:body='scope')
			q-tr(
				:key='scope.key' :props='scope'
				:class='{ "application-properties__current": scope.row.number === application.activeVersion }'
			)
				q-td(key='expand' :props='scope' auto-width)
					q-btn(
						flat round dense size='sm' color='primary'
						:icon='scope.expand ? "mdi-chevron-down" : "mdi-chevron-right"'
						:title='scope.expand ? "Свернуть свойства версии" : "Раскрыть свойства версии"'
						:aria-expanded='scope.expand' @click='scope.expand = !scope.expand'
					)
				q-td(key='version' :props='scope' auto-width)
					.text-weight-bold {{ versionName(scope.row) }}
				q-td(key='current' :props='scope')
					q-checkbox(
						dense color='primary' title='Выбрать текущую версию'
						:model-value='scope.row.number === application.activeVersion'
						@update:model-value='$event && (application.activeVersion = scope.row.number)'
					)
				q-td(key='created' :props='scope') {{ formatDate(scope.row.createdAt) }}
				q-td(key='author' :props='scope') {{ scope.row.author }}
				q-td(key='modified' :props='scope')
					| {{ formatDate(scope.row.updatedAt ?? scope.row.createdAt) }}
				q-td(key='status' :props='scope')
					span(:class='{ "application-properties__published": scope.row.status > 0 }')
						| {{ statusLabel(scope.row) }}
				q-td(key='actions' :props='scope' auto-width)
					q-btn(
						v-if='scope.row.number === application.activeVersion && scope.row.status > 0'
						unelevated color='primary' size='sm' label='Просмотр' icon='mdi-eye'
						@click='openVersion(scope.row.number)'
					)
			q-tr(v-if='scope.expand' :key='"details-" + scope.key' :props='scope')
				q-td(:colspan='scope.cols.length - 1')
					dl.application-properties__details.application-properties__version-details
						dt Название
						dd
							button.application-properties__value(
								v-if='scope.row.status === 0' type='button' title='Название версии'
							)
								| {{ versionName(scope.row) }}
								q-popup-edit(
									:model-value='versionName(scope.row)' :validate='validTitle'
									auto-save v-slot='editor'
									@update:model-value='saveVersionField(scope.row, "label", $event)'
								)
									q-input(v-model='editor.value' label='Название версии' dense autofocus @keydown.enter.prevent='editor.set()')
							span(v-else) {{ versionName(scope.row) }}
						dt Описание
						dd
							button.application-properties__value(type='button' title='Описание версии')
								| {{ scope.row.note || 'Добавить заметку' }}
								q-popup-edit(
									:model-value='scope.row.note' auto-save v-slot='editor'
									@update:model-value='saveVersionField(scope.row, "note", $event)'
								)
									q-input(
										v-model='editor.value' label='Описание версии' type='textarea' dense autogrow autofocus
										@keydown.ctrl.enter.prevent='editor.set()' @keydown.meta.enter.prevent='editor.set()'
									)
						dt Создано
						dd {{ formatDate(scope.row.createdAt) }} · автор версии {{ scope.row.author }}
						dt Изменено
						dd {{ formatDate(scope.row.updatedAt ?? scope.row.createdAt) }}
						dt Публикация
						dd {{ scope.row.status ? statusLabel(scope.row) : '—' }}
				q-td.application-properties__version-actions(auto-width)
					ApplicationVersionActions(
						:version='scope.row' :can-delete='rows.length > 1'
						@delete-version='emit("deleteVersion", $event)'
						@publish-version='showPublicationDialog'
						@view-version='openVersion'
						@create-version='emit("createVersion", $event)'
					)
	q-expansion-item.q-mt-md(icon='mdi-file-tree' label='Дерево версий')
		.application-properties__tree-layout.q-pa-md
			q-tree.application-properties__tree(
				default-expand-all no-selection-unset
				node-key='number' color='primary' icon='mdi-chevron-right' tick-strategy='strict'
				v-model:selected='selectedTreeVersion'
				:nodes='versionTree' :ticked='[application.activeVersion]'
				@update:ticked='setCurrentFromTree'
			)
			section.application-properties__tree-version(v-if='selectedVersion')
				h2.text-subtitle2.q-my-none Свойства версии
				.application-properties__tree-version-content.row.items-baseline.q-mt-sm
					dl.application-properties__details.application-properties__version-details.q-mt-none(
						class='application-properties__tree-version-properties'
					)
						dt Название
						dd
							| {{ versionName(selectedVersion) }}
							span(v-if='selectedVersion.number === application.activeVersion') {{ ' (текущая)' }}
						dt Описание
						dd.application-properties__version-note {{ selectedVersion.note || '—' }}
						dt Создано
						dd {{ formatDate(selectedVersion.createdAt) }}
						dt Автор
						dd {{ selectedVersion.author }}
						dt Изменено
						dd {{ formatDate(selectedVersion.updatedAt ?? selectedVersion.createdAt) }}
						dt Статус
						dd {{ statusLabel(selectedVersion) }}
						dt Публикация
						dd {{ selectedVersion.status ? statusLabel(selectedVersion) : '—' }}
					ApplicationVersionActions.application-properties__version-actions(
						:version='selectedVersion' :can-delete='rows.length > 1'
						@delete-version='emit("deleteVersion", $event)'
						@publish-version='showPublicationDialog'
						@view-version='openVersion'
						@create-version='emit("createVersion", $event)'
					)
	slot
ConfirmDialog(
	v-model='publicationDialogOpen' mode='publ'
	@publish='choosePublicationDestination' @hide='finishPublicationDialog'
)
MappingDialog(v-model='publicationMappingOpen' bd='DV-prod' @publish='completePublication(2)')
</template>

<style scoped lang="scss">
.application-properties__versions {
	padding: 16px;
	border: 1px solid var(--my-border-color);
	border-radius: var(--rad);
	background: white;
}

.application-properties__header {
	padding: 0 16px;
	gap: 12px;

	> .col {
		flex-basis: 9rem;
	}

	.application-properties__details {
		align-items: first baseline;
	}

	.application-properties__value {
		display: block;
	}
}

.application-properties__title {
	font-size: 1.2rem;
}

.application-properties__value {
	max-width: 100%;
	padding: 0;
	border: 0;
	border-bottom: 1px dotted currentColor;
	background: transparent;
	color: var(--q-primary);
	cursor: pointer;
	text-align: start;
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.application-properties__details {
	display: grid;
	grid-template-columns: max-content minmax(0, 1fr);
	gap: 2px 12px;
	font-size: 0.8rem;

	dd {
		overflow-wrap: anywhere;
		margin: 0;
	}
}

.application-properties__version-details {
	margin: 8px 0;
	white-space: normal;

	dt {
		color: #666;
	}
}

.application-properties__tree-layout {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	gap: 16px 4rem;
}

.application-properties__tree-version {
	flex: 1 1 14rem;
	min-width: 0;
}

.application-properties__tree-version-content {
	gap: 12px 4rem;
}

.application-properties__tree-version-properties {
	width: fit-content;
	max-width: min(100%, 24rem);
}

.application-properties__tree {
	width: fit-content;
	min-width: 280px;
	max-width: 100%;

	:deep(.q-tree__arrow) {
		scale: 1.25;
	}

	:deep(.q-tree__node-header:is(:hover, :focus) > .q-focus-helper) {
		opacity: 0;
	}

	:deep(.q-tree__node-header:focus-visible) {
		outline: 2px solid var(--q-primary);
		outline-offset: -2px;
	}

	:deep(.q-tree__node--selected) {
		background-color: hsl(205 31% 78% / 1);
	}

	@media (hover: hover) {
		:deep(.q-tree__node--link:not(.q-tree__node--selected):hover) {
			background-color: var(--bg-panel);
		}
	}
}

.application-properties__version-note {
	white-space: pre-wrap;
}

.application-properties__current > td {
	background: var(--selection);
	box-shadow: inset 0 -2px var(--q-primary);
}

.application-properties__published {
	color: #008489;
	font-weight: 600;
}

.application-properties__version-actions {
	min-width: 10.5rem;
}
</style>
