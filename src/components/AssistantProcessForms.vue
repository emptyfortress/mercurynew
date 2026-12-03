<script setup lang="ts">
import { computed, ref } from 'vue'
import AssistantProcessDiagram from '@/components/AssistantProcessDiagram.vue'

type PreviewField = {
	label: string
	value: string
}

const splitter = ref(55)
const selectedStage = ref<string>()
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
</script>

<template lang="pug">
q-splitter.assistant-process-forms(
	v-model='splitter'
	:limits='[30, 70]'
	:separator-style="{ backgroundColor: 'var(--my-border-color)' }"
	before-class='q-pr-md'
	after-class='q-pl-md q-pr-xs'
)
	template(v-slot:before='')
		AssistantProcessDiagram(select-stages @stage-change='selectedStage = $event')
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
		.column.flex-center.full-height.text-center.q-pa-md(v-else='')
			p.q-ma-none Выберите этап на схеме, чтобы увидеть его форму.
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
</style>
