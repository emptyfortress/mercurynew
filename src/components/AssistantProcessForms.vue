<script setup lang="ts">
import { computed, ref } from 'vue'
import AssistantProcessDiagram from '@/components/AssistantProcessDiagram.vue'
import MdiSend from '@/components/icons/MdiSend.vue'

type PreviewField = {
	label: string
	value: string
}

const emit = defineEmits<{ requestPreviewed: [] }>()
const splitter = ref(55)
const selectedStage = ref<string>()
const remarks = ref<Record<string, string>>({})
const remarkOpen = ref(false)
const editorDialogOpen = ref(false)
const requestFields: PreviewField[] = [
	{ label: 'Сотрудник', value: 'Анна Смирнова' },
	{ label: 'Место поездки', value: 'Казань' },
	{ label: 'Дата начала', value: '07.12.2026' },
	{ label: 'Дата окончания', value: '09.12.2026' },
	{ label: 'Цель поездки', value: 'Встреча с заказчиком' },
	{ label: 'Сумма аванса, ₽', value: '25 000' },
	{ label: 'Вложения', value: 'Программа поездки.pdf' },
]
const forms: Record<string, { title: string; participant: string; extraFields?: PreviewField[] }> = {
	request: {
		title: 'Заявка на командировку',
		participant: 'Сотрудник',
	},
	manager: {
		title: 'Согласование заявки',
		participant: 'Руководитель',
		extraFields: [{ label: 'Комментарий при возврате', value: '' }],
	},
	accounting: {
		title: 'Проверка расходов',
		participant: 'Бухгалтер',
		extraFields: [
			{ label: 'Фактические расходы, ₽', value: '23 600' },
			{ label: 'Отчёт о расходах', value: 'Авансовый отчёт.pdf' },
		],
	},
	approved: {
		title: 'Согласованная заявка',
		participant: 'Сотрудник',
		extraFields: [{ label: 'Статус', value: 'Согласована' }],
	},
	revision: {
		title: 'Доработка заявки',
		participant: 'Сотрудник',
		extraFields: [{ label: 'Замечание руководителя', value: 'Уточните цель поездки.' }],
	},
}

const selectedForm = computed(() => selectedStage.value ? forms[selectedStage.value] : undefined)

function selectStage(id?: string) {
	selectedStage.value = id
	remarkOpen.value = false
	if (id === 'request') emit('requestPreviewed')
}
</script>

<template lang="pug">
q-splitter.assistant-process-forms(
	v-model='splitter'
	:limits='[30, 70]'
	:separator-style="{ backgroundColor: 'var(--my-border-color)' }"
	before-class='q-pr-md'
	after-class='q-pl-md q-pr-xs q-pb-sm'
)
	template(v-slot:before='')
		AssistantProcessDiagram(select-stages @stage-change='selectStage')
	template(v-slot:after='')
		section(v-if='selectedForm' aria-labelledby='assistant-form-preview-title')
			h3#assistant-form-preview-title.text-h6.q-mt-none.q-mb-xs {{ selectedForm.title }}
			p.text-caption.q-mb-md {{ selectedForm.participant }}
			.assistant-process-forms__fields
				q-input(
					v-for='field in requestFields'
					:key='field.label'
					:model-value="selectedStage === 'request' ? '' : field.value"
					:label='field.label'
					outlined dense stack-label readonly bg-color='white'
				)
			.assistant-process-forms__fields.q-mt-md(v-if='selectedForm.extraFields')
				q-input(
					v-for='field in selectedForm.extraFields'
					:key='field.label'
					:model-value='field.value'
					:label='field.label'
					outlined dense stack-label readonly bg-color='white'
				)
			.row.items-center.q-gutter-sm.q-mt-sm
				q-btn(
					unelevated no-caps color='primary'
					label='Изменить форму'
					:aria-expanded='remarkOpen'
					@click='remarkOpen = !remarkOpen'
				)
				q-btn(
					flat no-caps color='primary'
					label='Редактировать вручную'
					aria-haspopup='dialog'
					@click='editorDialogOpen = true'
				)
			.row.no-wrap.items-start.q-gutter-sm.q-mt-sm(v-if='remarkOpen && selectedStage')
				q-input.col(
					v-model='remarks[selectedStage]'
					label='Замечание'
					placeholder='Опишите, что нужно изменить'
					type='textarea' outlined autogrow autofocus
				)
				q-btn(
					unelevated round color='primary'
					title='Отправить'
					:disable='!remarks[selectedStage]?.trim()'
				)
					q-icon
						MdiSend
		.column.flex-center.full-height.text-center.q-pa-md(v-else='')
			p.q-ma-none Выберите этап на схеме, чтобы увидеть его форму.
q-dialog(
	v-model='editorDialogOpen'
	backdrop-filter='blur(4px) saturate(150%)'
	aria-labelledby='assistant-form-editor-title'
)
	q-card.assistant-process-forms__dialog
		q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
		q-card-section
			h3#assistant-form-editor-title.text-h6.q-my-none Открыть форму в редакторе разметок?
		q-card-actions(align='right')
			q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
			q-btn(unelevated no-caps color='primary' label='Да' v-close-popup)
</template>

<style scoped lang="scss">
.assistant-process-forms {
	height: clamp(20rem, 55dvh, 35rem);
}

.assistant-process-forms__fields {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(11rem, 100%), 1fr));
	gap: 0.75rem;
}

.assistant-process-forms__dialog {
	width: 420px;
	max-width: calc(100vw - 32px);
}
</style>
