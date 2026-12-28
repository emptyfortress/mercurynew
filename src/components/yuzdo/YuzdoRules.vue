<script setup lang="ts">
import { useQuasar, type QTableColumn } from 'quasar'
import { computed, nextTick, ref } from 'vue'
import {
	newRule,
	operatorDocuments,
	ruleCards,
	ruleCreators,
	ruleLabel,
	ruleOperationLabel,
	ruleOperations,
	ruleReaders,
	ruleUpdaters,
	useYuzdoRules,
	type ProcessingRule,
	type RuleOperation,
	type XsltTransformation,
} from '@/stores/yuzdoRules'
import YuzdoCellValue from './YuzdoCellValue.vue'
import YuzdoDirectoryCell from './YuzdoDirectoryCell.vue'
import YuzdoRuleValueCell from './YuzdoRuleValueCell.vue'
import YuzdoTransformations from './YuzdoTransformations.vue'

const props = defineProps<{ connectionId: string; readOnly: boolean }>()
const $q = useQuasar()
const settings = useYuzdoRules().getSettings(props.connectionId)
const filter = ref<RuleOperation | null>(null)
const draft = ref<ProcessingRule | null>(null)
const expanded = ref(new Set<string>())
const highlighted = ref<string>()
const submitted = ref(false)
const transformationsOpen = ref(false)
const transformations = ref<InstanceType<typeof YuzdoTransformations>>()
const deleteDialog = ref(false)
const pendingDelete = ref<ProcessingRule>()

const columns: QTableColumn[] = [
	{ name: 'operation', label: 'Операция', field: 'operation', align: 'left' },
	{ name: 'document', label: 'Тип документа у оператора', field: 'documentType', align: 'left' },
	{ name: 'format', label: 'Версия формата', field: 'format', align: 'left' },
	{ name: 'card', label: 'Карточка Docsvision', field: 'cardId', align: 'left' },
	{ name: 'components', label: 'Компоненты', field: 'creatorId', align: 'left' },
	{ name: 'actions', label: '', field: 'id', align: 'right' },
]
const allOperations = [{ id: null, label: 'Все операции' }, ...ruleOperations]
const documentTypes = operatorDocuments.map(({ name }) => name)
const allFormats = [...new Set(operatorDocuments.flatMap(({ formats }) => formats))]
const cardKinds = ruleCards.filter(({ kind }) => kind === 'kind')

const original = computed(() => settings.rules.find(({ id }) => id === draft.value?.id))
const dirty = computed(() => transformations.value?.dirty || Boolean(
	draft.value && JSON.stringify(draft.value) !== JSON.stringify(original.value)
))
const rows = computed(() => {
	const active = draft.value
	const rows = settings.rules
		.filter((rule) => !filter.value || rule.operation === filter.value || rule.id === active?.id)
		.map((rule) => rule.id === active?.id ? active : rule)
	return active && !original.value ? [active, ...rows] : rows
})
const transformationOptions = computed(() =>
	settings.transformations.map(({ id, name }) => ({ id, label: name }))
)
const operatorDocument = computed(() => operatorDocuments.find(({ name }) =>
	name === draft.value?.documentType.trim()
))
const formats = computed(() => operatorDocument.value?.formats ?? allFormats)
const duplicate = computed(() => {
	const rule = draft.value
	if (!rule?.operation) return undefined

	return settings.rules.find((other) => {
		if (rule.id === other.id || rule.operation !== other.operation) return false
		if (rule.operation === 'send') return rule.cardId === other.cardId
		return rule.documentType.trim() === other.documentType && rule.format.trim() === other.format
	})
})
const validationError = computed(() => {
	const rule = draft.value
	if (!submitted.value || !rule) return ''
	if (!rule.operation) return 'Выберите операцию.'
	if (rule.operation !== 'send' && !rule.documentType.trim()) {
		return 'Укажите тип документа у оператора.'
	}
	if (operatorDocument.value?.requiresFormat && !rule.format.trim()) {
		return 'Укажите версию формата.'
	}
	if (!rule.cardId) return 'Выберите карточку Docsvision.'
	if (rule.operation === 'send' && (!rule.readerId || !rule.updaterId)) {
		return 'Выберите компоненты чтения и изменения.'
	}
	if (rule.operation !== 'send' && !rule.creatorId) return 'Выберите компонент создания.'
	return ''
})

function isEditing(id: string) {
	return !props.readOnly && draft.value?.id === id
}

function usesOperatorDocument(operation: RuleOperation | null) {
	return operation === 'receive' || operation === 'archive'
}

function edit(rule: ProcessingRule) {
	if (props.readOnly || draft.value) return
	highlighted.value = undefined
	draft.value = { ...rule }
}

function cancelRule() {
	if (draft.value && !original.value) expanded.value.delete(draft.value.id)
	draft.value = null
	submitted.value = false
	highlighted.value = undefined
}

function discardChanges() {
	cancelRule()
	transformations.value?.resetEditor()
}

function changeOperation(operation: RuleOperation) {
	const rule = draft.value
	if (!rule || props.readOnly || rule.operation === operation) return

	if (usesOperatorDocument(rule.operation) && usesOperatorDocument(operation)) {
		rule.operation = operation
		return
	}

	const cardIsKind = cardKinds.some(({ id }) => id === rule.cardId)
	draft.value = {
		...newRule(operation, rule.id),
		cardId: operation === 'send' || cardIsKind ? rule.cardId : null,
	}
}

function changeDocument(value: string) {
	if (!draft.value || props.readOnly || draft.value.documentType === value) return
	draft.value.documentType = value
	draft.value.format = ''
}

function toggleDetails(id: string) {
	if (expanded.value.has(id)) expanded.value.delete(id)
	else expanded.value.add(id)
}

async function showDuplicate() {
	const rule = duplicate.value
	if (!rule) return
	if (filter.value && filter.value !== rule.operation) filter.value = rule.operation
	highlighted.value = rule.id
	await nextTick()
	const row = document.getElementById(`yuzdo-rule-${rule.id}`)
	row?.focus({ preventScroll: true })
	row?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
}

function saveRule() {
	const rule = draft.value
	if (!rule || props.readOnly) return
	submitted.value = true
	if (validationError.value || duplicate.value) return

	const saved = {
		...rule,
		documentType: rule.documentType.trim(),
		format: rule.format.trim(),
	}
	const index = settings.rules.findIndex(({ id }) => id === saved.id)
	if (index === -1) settings.rules.unshift(saved)
	else settings.rules.splice(index, 1, saved)
	if (filter.value && filter.value !== saved.operation) filter.value = saved.operation
	cancelRule()
	$q.notify({ message: 'Правило сохранено', icon: 'mdi-check' })
}

function requestDelete(rule: ProcessingRule) {
	if (props.readOnly || draft.value) return
	pendingDelete.value = rule
	deleteDialog.value = true
}

function deleteRule() {
	const rule = pendingDelete.value
	if (!rule || props.readOnly) return
	settings.rules = settings.rules.filter(({ id }) => id !== rule.id)
	expanded.value.delete(rule.id)
	deleteDialog.value = false
	$q.notify({ message: 'Правило удалено', icon: 'mdi-check' })
}

function saveTransformation(transformation: XsltTransformation) {
	if (props.readOnly) return
	const index = settings.transformations.findIndex(({ id }) => id === transformation.id)
	if (index === -1) settings.transformations.push(transformation)
	else settings.transformations.splice(index, 1, transformation)
	$q.notify({ message: 'Преобразование сохранено', icon: 'mdi-check' })
}

function removeTransformation(id: string) {
	if (props.readOnly || draft.value?.transformationId === id ||
		settings.rules.some((rule) => rule.transformationId === id)) return

	settings.transformations = settings.transformations.filter((item) => item.id !== id)
	$q.notify({ message: 'Преобразование удалено', icon: 'mdi-check' })
}

defineExpose({ dirty, discardChanges })
</script>

<template lang="pug">
section.q-pt-md
	.row.items-center.q-gutter-sm.q-mb-md
		q-select.yuzdo-rule-filter(
			v-model="filter",
			outlined dense options-dense emit-value map-options,
			label="Операция",
			:options="allOperations",
			:display-value="ruleOperationLabel(filter) || 'Все операции'",
			option-value="id"
		)
		q-space
		q-btn(
			outline no-caps color="primary",
			icon="mdi-xml",
			label="Преобразования",
			@click="transformationsOpen = true"
		)
		q-btn(
			unelevated no-caps color="primary",
			icon="mdi-plus",
			label="Добавить правило",
			:disable="readOnly || Boolean(draft)",
			@click="edit(newRule())"
		)

	q-table.yuzdo-rules-table(
		flat bordered dense separator="cell",
		:rows="rows",
		:columns="columns",
		row-key="id",
		:rows-per-page-options="[0]",
		hide-pagination,
		:no-data-label="filter ? 'Нет правил для выбранной операции' : 'Правил пока нет'"
	)
		template(#body="scope")
			q-tr(
				:props="scope",
				:key="scope.row.id",
				:id="`yuzdo-rule-${scope.row.id}`",
				tabindex="-1",
				:class="{ 'bg-blue-1': isEditing(scope.row.id) || highlighted === scope.row.id }"
			)
				q-td(key="operation", :props="scope")
					.row.items-center.no-wrap
						q-btn(
							v-if="usesOperatorDocument(scope.row.operation)",
							flat round dense size="sm",
							:icon="expanded.has(scope.row.id) ? 'mdi-chevron-down' : 'mdi-chevron-right'",
							:title="expanded.has(scope.row.id) ? 'Свернуть правило' : 'Раскрыть правило'",
							:aria-expanded="expanded.has(scope.row.id)",
							@click="toggleDetails(scope.row.id)"
						)
						YuzdoCellValue(
							v-if="isEditing(scope.row.id)",
							:value="ruleOperationLabel(scope.row.operation)"
						)
							q-select.yuzdo-rule-operation(
								outlined dense options-dense emit-value map-options,
								:model-value="scope.row.operation",
								:display-value="ruleOperationLabel(scope.row.operation) || 'Выбрать операцию'",
								:options="ruleOperations",
								option-value="id",
								@update:model-value="changeOperation"
							)
						YuzdoCellValue(v-else, :value="ruleOperationLabel(scope.row.operation)")
				q-td(key="document", :props="scope")
					YuzdoCellValue(
						v-if="isEditing(scope.row.id) && usesOperatorDocument(scope.row.operation)",
						:value="scope.row.documentType"
					)
						YuzdoRuleValueCell(
							:model-value="scope.row.documentType",
							:options="documentTypes",
							placeholder="Указать тип",
							@update:model-value="changeDocument"
						)
					YuzdoCellValue(v-else, :value="scope.row.documentType")
					template(v-if="isEditing(scope.row.id) && duplicate && scope.row.operation !== 'send'")
						.text-caption.text-negative Такое правило уже есть
						q-btn(
							flat dense no-caps color="primary" size="sm",
							label="Показать правило",
							@click="showDuplicate"
						)
				q-td(key="format", :props="scope")
					YuzdoCellValue(
						v-if="isEditing(scope.row.id) && usesOperatorDocument(scope.row.operation)",
						:value="scope.row.format"
					)
						YuzdoRuleValueCell(
							v-model="scope.row.format",
							:options="formats",
							placeholder="Указать версию"
						)
					YuzdoCellValue(v-else, :value="scope.row.format")
				q-td(key="card", :props="scope")
					YuzdoDirectoryCell(
						v-if="scope.row.operation",
						v-model="scope.row.cardId",
						:options="scope.row.operation === 'send' ? ruleCards : cardKinds",
						:prompt="scope.row.operation === 'send' ? 'Выбрать тип или вид' : 'Выбрать вид'",
						:read-only="!isEditing(scope.row.id)"
					)
					span(v-else) —
					template(v-if="isEditing(scope.row.id) && duplicate && scope.row.operation === 'send'")
						.text-caption.text-negative Такое правило уже есть
						q-btn(
							flat dense no-caps color="primary" size="sm",
							label="Показать правило",
							@click="showDuplicate"
						)
				q-td.yuzdo-rule-components(key="components", :props="scope")
					template(v-if="scope.row.operation === 'send'")
						div
							.text-caption.text-grey-7 Чтение
							YuzdoDirectoryCell(
								v-model="scope.row.readerId",
								:options="ruleReaders",
								prompt="Выбрать компонент",
								:read-only="!isEditing(scope.row.id)"
							)
						div.q-mt-xs
							.text-caption.text-grey-7 Изменение
							YuzdoDirectoryCell(
								v-model="scope.row.updaterId",
								:options="ruleUpdaters",
								prompt="Выбрать компонент",
								:read-only="!isEditing(scope.row.id)"
							)
					template(v-else-if="usesOperatorDocument(scope.row.operation)")
						.text-caption.text-grey-7 Создание
						YuzdoDirectoryCell(
							v-model="scope.row.creatorId",
							:options="ruleCreators",
							prompt="Выбрать компонент",
							:read-only="!isEditing(scope.row.id)"
						)
					span(v-else) —
				q-td(key="actions", :props="scope")
					div(v-if="isEditing(scope.row.id)")
						q-btn(
							flat round dense color="positive",
							icon="mdi-check",
							title="Сохранить правило",
							:disable="Boolean(duplicate)",
							@click="saveRule"
						)
						q-btn(
							flat round dense color="primary",
							icon="mdi-close",
							title="Отмена",
							@click="cancelRule"
						)
					div(v-else-if="!readOnly")
						q-btn(
							flat round dense color="primary",
							icon="mdi-pencil-outline",
							title="Изменить правило",
							:disable="Boolean(draft)",
							@click="edit(scope.row)"
						)
						q-btn(
							flat round dense color="primary",
							icon="mdi-dots-vertical",
							title="Действия с правилом",
							:disable="Boolean(draft)"
						)
							q-menu
								q-list(dense)
									q-item(clickable, v-close-popup, @click="requestDelete(scope.row)")
										q-item-section Удалить
			q-tr.bg-blue-grey-1(
				v-if="usesOperatorDocument(scope.row.operation) && expanded.has(scope.row.id)",
				:key="`${scope.row.id}-details`"
			)
				q-td(:colspan="columns.length")
					div.q-py-sm.q-pl-lg
						.text-caption.text-grey-8 Преобразование дополнительных атрибутов (XSLT)
						YuzdoDirectoryCell(
							v-model="scope.row.transformationId",
							:options="transformationOptions",
							prompt="Выбрать преобразование",
							:read-only="!isEditing(scope.row.id)"
						)
			q-tr(v-if="isEditing(scope.row.id) && validationError", :key="`${scope.row.id}-error`")
				q-td.text-negative(:colspan="columns.length", role="status") {{ validationError }}

	YuzdoTransformations(
		ref="transformations",
		v-model="transformationsOpen",
		:transformations="settings.transformations",
		:rules="settings.rules",
		:draft-rule="draft",
		:read-only="readOnly",
		@save="saveTransformation",
		@remove="removeTransformation"
	)

	q-dialog(v-model="deleteDialog", backdrop-filter="blur(4px) saturate(150%)")
		q-card.yuzdo-rule-confirmation
			q-btn.close(round color="negative", icon="mdi-close", title="Закрыть", v-close-popup)
			q-card-section
				.text-h6 Удалить правило?
				.text-body2.q-mt-sm(v-if="pendingDelete") {{ ruleLabel(pendingDelete) }}
			q-card-actions(align="right")
				q-btn(flat no-caps color="primary", label="Отмена", v-close-popup)
				q-btn(
					unelevated no-caps color="negative",
					label="Удалить",
					:disable="readOnly",
					@click="deleteRule"
				)
</template>

<style scoped lang="scss">
.yuzdo-rule-filter {
	min-width: min(15rem, 100%);
}

.yuzdo-rules-table :deep(.q-table) {
	min-width: 48rem;
}

.yuzdo-rules-table :deep(td) {
	vertical-align: middle;
}

.yuzdo-rule-operation {
	min-width: 10rem;
}

.yuzdo-rule-components {
	min-width: 13rem;
}

.yuzdo-rule-confirmation {
	width: min(28rem, calc(100vw - 5rem));
}
</style>
