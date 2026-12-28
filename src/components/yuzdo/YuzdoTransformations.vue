<script setup lang="ts">
import { uid } from 'quasar'
import { computed, ref } from 'vue'
import {
	exampleStylesheet,
	ruleLabel,
	type ProcessingRule,
	type XsltTransformation,
} from '@/stores/yuzdoRules'

const open = defineModel<boolean>({ required: true })
const props = defineProps<{
	transformations: XsltTransformation[]
	rules: ProcessingRule[]
	draftRule: ProcessingRule | null
	readOnly: boolean
}>()
const emit = defineEmits<{
	save: [transformation: XsltTransformation]
	remove: [id: string]
}>()

const editor = ref<XsltTransformation | null>(null)
const pendingDelete = ref<XsltTransformation | null>(null)
const submitted = ref(false)
const reading = ref(false)
const fileError = ref('')
let fileRead = 0

const original = computed(() => props.transformations.find(({ id }) => id === editor.value?.id))
const dirty = computed(() => Boolean(editor.value && !props.readOnly && (
	editor.value.name !== (original.value?.name ?? '') ||
	editor.value.text !== (original.value?.text ?? exampleStylesheet)
)))
const editorReferences = computed(() => references(editor.value?.id))
const deleteReferences = computed(() => references(pendingDelete.value?.id))
const title = computed(() => {
	if (pendingDelete.value) return 'Удалить преобразование?'
	if (!editor.value) return 'Преобразования XSLT'
	if (props.readOnly) return editor.value.name
	return original.value ? 'Изменить преобразование' : 'Новое преобразование'
})
const nameError = computed(() => {
	if (!submitted.value || !editor.value) return ''
	const name = editor.value.name.trim()
	if (!name) return 'Введите имя'
	if (nameTaken(name, editor.value.id)) return 'Преобразование с таким именем уже есть'
	return ''
})
const textError = computed(() => {
	if (!submitted.value || !editor.value) return ''
	const text = editor.value.text.trim()
	if (!text) return 'Введите текст XSLT'

	const document = new DOMParser().parseFromString(text, 'application/xml')
	if (document.getElementsByTagNameNS('*', 'parsererror').length) return 'Проверьте синтаксис XML'

	const root = document.documentElement
	const xslt = 'http://www.w3.org/1999/XSL/Transform'
	const stylesheet = root.namespaceURI === xslt &&
		['stylesheet', 'transform'].includes(root.localName)
	if (!stylesheet && !root.hasAttributeNS(xslt, 'version')) return 'Укажите таблицу стилей XSLT'
	return ''
})

function references(id: string | undefined) {
	if (!id) return []
	const matching = props.rules.filter((rule) => rule.transformationId === id)
	const draft = props.draftRule
	const labels = matching.map((rule) => ({ id: rule.id, label: ruleLabel(rule) }))
	if (draft?.transformationId === id && !matching.some((rule) => rule.id === draft.id)) {
		labels.push({ id: draft.id, label: `${ruleLabel(draft)} (черновик)` })
	}
	return labels
}

function nameTaken(name: string, except?: string) {
	const search = name.toLocaleLowerCase('ru')
	return props.transformations.some((item) =>
		item.id !== except && item.name.toLocaleLowerCase('ru') === search
	)
}

function edit(transformation: XsltTransformation) {
	resetEditor()
	editor.value = { ...transformation }
}

function add() {
	if (props.readOnly) return
	edit({ id: uid(), name: '', text: exampleStylesheet })
}

function copy(transformation: XsltTransformation) {
	if (props.readOnly) return
	const base = `${transformation.name} (копия)`
	let name = base
	let index = 2
	while (nameTaken(name)) name = `${base} ${index++}`
	edit({ id: uid(), name, text: transformation.text })
}

function resetEditor() {
	editor.value = null
	submitted.value = false
	fileError.value = ''
	reading.value = false
	fileRead++
}

function resetDialog() {
	resetEditor()
	pendingDelete.value = null
}

async function readFile(file: File | File[] | null) {
	if (props.readOnly || !editor.value || !(file instanceof File)) return

	const request = ++fileRead
	fileError.value = ''
	reading.value = true
	try {
		const text = await file.text()
		if (request === fileRead && editor.value) editor.value.text = text
	} catch {
		if (request === fileRead) fileError.value = 'Не удалось прочитать файл'
	} finally {
		if (request === fileRead) reading.value = false
	}
}

function save() {
	if (props.readOnly || reading.value || !editor.value) return
	submitted.value = true
	if (nameError.value || textError.value) return

	emit('save', { ...editor.value, name: editor.value.name.trim() })
	resetEditor()
}

function remove() {
	if (props.readOnly || !pendingDelete.value || deleteReferences.value.length) return
	emit('remove', pendingDelete.value.id)
	pendingDelete.value = null
}

defineExpose({ dirty, resetEditor })
</script>

<template lang="pug">
q-dialog(
	v-model="open",
	:persistent="Boolean(editor || pendingDelete)",
	backdrop-filter="blur(4px) saturate(150%)",
	@hide="resetDialog"
)
	q-card.yuzdo-xslt
		q-btn.close(
			round color="negative", icon="mdi-close", title="Закрыть", v-close-popup
		)
		q-card-section
			.text-h6 {{ title }}
		q-separator
		q-form(v-if="editor", @submit="save")
			q-card-section.q-gutter-y-md
				q-banner.bg-amber-1.rounded-borders(v-if="editorReferences.length", dense)
					.text-weight-medium Используется в правилах
					ul.q-my-xs.q-pl-lg
						li(v-for="rule in editorReferences", :key="rule.id") {{ rule.label }}
					div(v-if="!readOnly")
						| Сохранение обновит преобразование во всех этих правилах.
				q-input(
					v-if="!readOnly",
					v-model="editor.name",
					outlined dense autofocus,
					label="Имя",
					:error="Boolean(nameError)",
					:error-message="nameError",
					hide-bottom-space
				)
				q-file(
					v-if="!readOnly",
					:model-value="null",
					accept=".xslt,.xsl,.xml",
					outlined dense,
					label="Загрузить текст из файла",
					:loading="reading",
					:error="Boolean(fileError)",
					:error-message="fileError",
					hide-bottom-space,
					@update:model-value="readFile"
				)
					template(#prepend)
						q-icon(name="mdi-file-upload-outline")
				q-input.yuzdo-xslt-source(
					v-model="editor.text",
					outlined,
					type="textarea",
					label="Текст XSLT",
					rows="10",
					spellcheck="false",
					:readonly="readOnly || reading",
					:error="Boolean(textError)",
					:error-message="textError",
					hide-bottom-space
				)
			q-card-actions(align="right")
				q-btn(
					flat no-caps color="primary",
					:label="readOnly ? 'К списку' : 'Отмена'",
					@click="resetEditor"
				)
				q-btn(
					v-if="!readOnly",
					unelevated no-caps color="primary",
					label="Сохранить",
					type="submit",
					:disable="reading"
				)
		template(v-else-if="pendingDelete")
			q-card-section
				p.q-mt-none «{{ pendingDelete.name }}»
				template(v-if="deleteReferences.length")
					p.q-mb-xs Замените или снимите преобразование в этих правилах:
					ul.q-my-xs.q-pl-lg
						li(v-for="rule in deleteReferences", :key="rule.id") {{ rule.label }}
			q-card-actions(align="right")
				q-btn(flat no-caps color="primary", label="Отмена", @click="pendingDelete = null")
				q-btn(
					unelevated no-caps color="negative",
					label="Удалить",
					:disable="readOnly || Boolean(deleteReferences.length)",
					@click="remove"
				)
		template(v-else)
			q-list.yuzdo-xslt-list(v-if="transformations.length", separator)
				q-item(v-for="item in transformations", :key="item.id")
					q-item-section
						q-item-label {{ item.name }}
						q-item-label(caption) Правил: {{ references(item.id).length }}
					q-item-section(side)
						.row.no-wrap
							q-btn(
								flat round dense color="primary",
								:icon="readOnly ? 'mdi-eye-outline' : 'mdi-pencil-outline'",
								:title="readOnly ? 'Просмотреть' : 'Изменить'",
								@click="edit(item)"
							)
							template(v-if="!readOnly")
								q-btn(
									flat round dense color="primary",
									icon="mdi-content-duplicate",
									title="Создать копию",
									@click="copy(item)"
								)
								q-btn(
									flat round dense color="negative",
									icon="mdi-delete-outline",
									title="Удалить",
									@click="pendingDelete = item"
								)
			q-card-section.text-grey-7(v-else) Список преобразований пуст
			q-card-actions(align="right")
				q-btn(flat no-caps color="primary", label="Закрыть", v-close-popup)
				q-btn(
					v-if="!readOnly",
					unelevated no-caps color="primary",
					icon="mdi-plus",
					label="Добавить преобразование",
					@click="add"
				)
</template>

<style scoped lang="scss">
.yuzdo-xslt {
	width: min(42rem, calc(100vw - 5rem));
}

.yuzdo-xslt-list {
	max-height: 50vh;
	overflow-y: auto;
}

.yuzdo-xslt-source :deep(textarea) {
	font-family: monospace;
}
</style>
