<script setup lang="ts">
import { computed, ref } from 'vue'
import { useStorage } from '@vueuse/core'
import AssistantDataset from '@/components/AssistantDataset.vue'
import AssistantProcessDiagram from '@/components/AssistantProcessDiagram.vue'
import AssistantProcessForms from '@/components/AssistantProcessForms.vue'
import AssistantTests from '@/components/AssistantTests.vue'
import PromptDesigner from '@/components/PromptDesigner.vue'
import MdiApplicationBracesOutline from '@/components/icons/MdiApplicationBracesOutline.vue'

const activeTab = ref('prompt-designer')
const editingPlan = ref(false)
const planText = ref(
	[
		'1. Настроить карточку «Командировка»',
		'Добавить сотрудника, место и цель поездки, даты, сумму аванса и вложения.',
		'',
		'2. Распределить права по ролям',
		'Сотрудник заполняет заявку, руководитель согласует, бухгалтер проверяет расходы.',
		'',
		'3. Собрать маршрут согласования',
		'Направлять заявку руководителю, затем бухгалтеру.',
		'При возврате на доработку уведомлять сотрудника.',
		'',
		'4. Подготовить реестр и примеры',
		'Вывести сотрудника, даты и статус в реестр.',
		'Заполнить его заявками на разных этапах согласования.',
		'',
		'5. Проверить основные сценарии',
		'Пройти согласование, возврат на доработку и повторную отправку.',
		'Проверить права доступа и обязательные поля.',
	].join('\n')
)

function openProcessDiagram() {
	editingPlan.value = false
	activeTab.value = 'process-diagram'
}

const applications = useStorage(
	'assistant-applications',
	[{ id: 'business-trips', name: 'Командировки' }],
	undefined,
	{
		mergeDefaults: (stored) =>
			stored.filter(({ id }) => !['contracts', 'service-requests', 'test'].includes(id)),
	}
)
const removedLegacyTest = useStorage('assistant-applications-test-removed', false)
if (!removedLegacyTest.value) {
	applications.value = applications.value.filter(({ name }) => name.trim().toLowerCase() !== 'тест')
	removedLegacyTest.value = true
}
const selectedApplicationId = ref(applications.value[0]?.id)
const selectedApplication = computed(() =>
	applications.value.find(({ id }) => id === selectedApplicationId.value)
)
</script>

<template lang="pug">
q-page(padding)
	.assistant-editor.q-pa-md.scroll
		.assistant-editor__header.row.items-start
			.assistant-editor__heading.row.items-center.no-wrap
				.assistant-editor__application(v-if='selectedApplication')
					q-icon(color='secondary' size='2.2rem')
						MdiApplicationBracesOutline
					div
						.assistant-editor__type.text-overline ИИ-помощник
						h2.assistant-editor__name Новое приложение
			.assistant-editor__actions.row.items-center.no-wrap
				// q-btn(unelevated no-caps color='green' size='sm' label='Run')
				q-btn.q-ml-xs(flat round color='primary' size='sm' icon='mdi-sync' title='Обновить')
		q-tabs.assistant-tabs.q-mt-md.text-primary(
			v-model='activeTab'
			align='left'
			dense no-caps mobile-arrows
			indicator-color='primary'
		)
			q-tab(name='prompt-designer' label='Задача')
			q-tab(name='plan' label='План')
			q-tab(name='process-diagram' label='Схема процесса')
			q-tab(name='forms' label='Формы')
			q-tab(name='dataset' label='Датасет')
			q-tab(name='tests' label='Тесты')
		q-tab-panels.bg-transparent(
			:model-value='activeTab'
			keep-alive keep-alive-include='process-diagram,forms,dataset,tests'
		)
			q-tab-panel.q-px-none(name='prompt-designer')
				PromptDesigner(
					v-if='selectedApplication'
					:key='selectedApplication.id'
					:application-id='selectedApplication.id'
					@next="activeTab = 'plan'"
				)
			q-tab-panel.q-px-none(name='plan')
				section.assistant-plan(aria-labelledby='assistant-plan-title')
					h3#assistant-plan-title.text-h6.q-my-none План создания приложения «Командировки»
					p.q-mt-xs.q-mb-md Демонстрационный сценарий согласования заявок и учёта расходов.
					q-input(
						v-if='editingPlan'
						v-model='planText'
						type='textarea' outlined autogrow autofocus bg-color='white'
						aria-labelledby='assistant-plan-title'
					)
					p.assistant-plan__text.q-my-none(v-else='') {{ planText }}
					.row.justify-start.q-gutter-sm.q-mt-sm
						q-btn(
							flat no-caps color='primary'
							:label="editingPlan ? 'Готово' : 'Редактировать'"
							@click='editingPlan = !editingPlan'
						)
						q-btn(unelevated no-caps color='primary' label='Далее' @click='openProcessDiagram')
			q-tab-panel.q-px-none(name='process-diagram')
				AssistantProcessDiagram(@next="activeTab = 'dataset'")
			q-tab-panel.q-px-none(name='forms')
				AssistantProcessForms
			q-tab-panel.q-px-none(name='dataset')
				AssistantDataset(@next="activeTab = 'forms'")
			q-tab-panel.q-px-none(name='tests')
				AssistantTests
</template>

<style scoped lang="scss">
.assistant-editor {
	height: calc(100dvh - 180px);
	min-height: 180px;
}

.assistant-editor__header {
	gap: 0.5rem 1rem;
}

.assistant-editor__heading {
	flex: 1 1 12rem;
	min-width: 0;
}

.assistant-editor__actions {
	margin-left: auto;
}

.assistant-editor__application {
	display: grid;
	grid-template-columns: auto minmax(0, 1fr);
	align-items: center;
	column-gap: 0.7rem;
	min-width: 0;
	margin-left: 1rem;
}

.assistant-editor__type {
	color: $blue-grey-6;
	line-height: 1;
}

.assistant-editor__name {
	margin: 0;
	font-size: 1rem;
	font-weight: 600;
	line-height: 1.5;
	overflow-wrap: anywhere;
	text-transform: uppercase;
}

.assistant-tabs {
	border-bottom: 1px solid var(--my-border-color);
}

.assistant-plan {
	max-width: 46rem;
}

.assistant-plan__text {
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}
</style>
