<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useStorage } from '@vueuse/core'
import { useRoute } from 'vue-router'
import AssistantDataset from '@/components/AssistantDataset.vue'
import AssistantProcessDiagram from '@/components/AssistantProcessDiagram.vue'
import AssistantProcessForms from '@/components/AssistantProcessForms.vue'
import AssistantTests from '@/components/AssistantTests.vue'
import PromptDesigner from '@/components/PromptDesigner.vue'
import LucideListOrdered from '@/components/icons/LucideListOrdered.vue'
import MdiApplicationBracesOutline from '@/components/icons/MdiApplicationBracesOutline.vue'

const route = useRoute()
const initialApplicationName = computed(() => {
	const name = route.query.applicationName
	return typeof name === 'string' && name.trim() ? name.trim() : 'Новое приложение'
})
const activeTab = ref('prompt-designer')
const planOpen = ref(false)
const editingPlan = ref(false)
const planProgress = reactive({
	requestForm: false,
	roleRules: false,
	processDiagram: false,
	dataset: false,
	tests: false,
})

const planSteps = ref<{ id: keyof typeof planProgress; title: string; description: string }[]>([
	{
		id: 'requestForm',
		title: '1. Настроить карточку «Командировка»',
		description: 'Добавить сотрудника, место и цель поездки, даты, сумму аванса и вложения.',
	},
	{
		id: 'roleRules',
		title: '2. Распределить права по ролям',
		description: 'Сотрудник заполняет заявку, руководитель согласует, бухгалтер проверяет расходы.',
	},
	{
		id: 'processDiagram',
		title: '3. Собрать маршрут согласования',
		description: 'Направлять заявку руководителю, затем бухгалтеру.\n' +
			'При возврате на доработку уведомлять сотрудника.',
	},
	{
		id: 'dataset',
		title: '4. Подготовить реестр и примеры',
		description: 'Вывести сотрудника, даты и статус в реестр.\n' +
			'Заполнить его заявками на разных этапах согласования.',
	},
	{
		id: 'tests',
		title: '5. Проверить основные сценарии',
		description: 'Пройти согласование, возврат на доработку и повторную отправку.\n' +
			'Проверить права доступа и обязательные поля.',
	},
])

function finishProcessDiagram() {
	planProgress.processDiagram = true
	activeTab.value = 'forms'
}

function assistantPageStyle(offset: number) {
	return { height: `calc(100dvh - ${offset}px)` }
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
const selectedApplicationId = ref(applications.value[0]?.id ?? 'business-trips')
</script>

<template lang="pug">
q-page.column.no-wrap(padding :style-fn='assistantPageStyle')
	.assistant-editor.col.column.no-wrap.q-pa-md.overflow-hidden
		.assistant-editor__header.col-auto.row.items-start
			.assistant-editor__heading.row.items-center.no-wrap
				.assistant-editor__application
					q-icon(color='secondary' size='2.2rem')
						MdiApplicationBracesOutline
					div
						.assistant-editor__type.text-overline ИИ-помощник
						h2.assistant-editor__name {{ initialApplicationName }}
			.assistant-editor__actions.row.items-center.no-wrap
				q-btn(
					flat no-caps color='primary' size='md'
					aria-haspopup='dialog'
					@click='planOpen = true'
				)
					q-icon.q-mr-sm(aria-hidden='true')
						LucideListOrdered
					span План
				// q-btn(unelevated no-caps color='green' size='sm' label='Run')
				q-btn.q-ml-xs(flat round color='primary' size='sm' icon='mdi-sync' title='Обновить')
		q-tabs.assistant-tabs.col-auto.q-mt-md.text-primary(
			v-model='activeTab'
			align='left'
			dense no-caps mobile-arrows
			indicator-color='primary'
		)
			q-tab(name='prompt-designer' label='Задача')
			q-tab(name='process-diagram' label='Бизнес-процесс')
			q-tab(name='forms' label='Формы')
			q-tab(name='tests' label='Отладка')
			q-tab(name='publication' label='Публикация')
		q-tab-panels.assistant-editor__panels.col.bg-transparent(
			:model-value='activeTab'
			keep-alive keep-alive-include='prompt-designer,process-diagram,forms,tests'
		)
			q-tab-panel.full-height.column.no-wrap.q-px-none(name='prompt-designer')
				p.col-auto.q-mt-none.q-mb-md
					| В диалоге слева опишите, что должно делать приложение.
					| Справа укажите его название и нажмите «Собрать спеку».
					| Проверьте спецификацию и список участников, при необходимости внесите правки.
				PromptDesigner(
					:key="selectedApplicationId + ':' + initialApplicationName"
					:application-id='selectedApplicationId'
					:initial-application-name='initialApplicationName'
					@next="activeTab = 'process-diagram'"
					@role-rules-ready='planProgress.roleRules = $event'
				)
			q-tab-panel.q-px-none(name='process-diagram')
				AssistantProcessDiagram(@next='finishProcessDiagram')
			q-tab-panel.q-px-none(name='forms')
				AssistantProcessForms(@request-previewed='planProgress.requestForm = true')
			q-tab-panel.q-px-none(name='tests')
				AssistantDataset.q-mb-lg(@dataset-ready='planProgress.dataset = $event')
				AssistantTests(@run-completed='planProgress.tests = true')
			q-tab-panel.q-px-none(name='publication')
	q-dialog(
		v-model='planOpen'
		backdrop-filter='blur(4px) saturate(150%)'
		aria-labelledby='assistant-plan-title'
		@before-hide='editingPlan = false'
	)
		q-card.assistant-plan.column.no-wrap
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-card-section
				h3#assistant-plan-title.text-h6.q-my-none План создания приложения «Командировки»
				p.q-mt-xs.q-mb-none Демонстрационный сценарий согласования заявок и учёта расходов.
			q-card-section.col.scroll.q-pt-none
				q-markup-table(flat bordered wrap-cells)
					thead
						tr
							th#assistant-plan-item.text-left(scope='col') Пункт плана
							th#assistant-plan-description.text-left(scope='col') Описание
							th.text-center(scope='col') Выполнено
					tbody
						tr(v-for='step in planSteps' :key='step.id')
							td.assistant-plan__item
								q-input(
									v-if='editingPlan'
									v-model='step.title'
									type='textarea' outlined dense autogrow
									aria-labelledby='assistant-plan-item'
								)
								span.text-weight-medium(v-else='') {{ step.title }}
							td.assistant-plan__text
								q-input(
									v-if='editingPlan'
									v-model='step.description'
									type='textarea' outlined dense autogrow
									aria-labelledby='assistant-plan-description'
								)
								span(v-else='') {{ step.description }}
							td.text-center
								q-icon(
									:name="planProgress[step.id] ? 'mdi-check-circle-outline' : 'mdi-clock-outline'"
									:color="planProgress[step.id] ? 'positive' : 'grey-8'"
									:title="planProgress[step.id] ? 'Выполнено' : 'Не выполнено'"
									size='20px'
								)
								span.assistant-plan__status-label
									| {{ planProgress[step.id] ? 'Выполнено' : 'Не выполнено' }}
			q-card-actions(align='right')
				q-btn(
					flat no-caps color='primary'
					:label="editingPlan ? 'Готово' : 'Редактировать'"
					@click='editingPlan = !editingPlan'
				)
				q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
</template>

<style scoped lang="scss">
.assistant-editor,
.assistant-editor__panels {
	min-height: 0;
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
	width: 54rem;
	max-width: calc(100vw - 48px);
}

.assistant-plan__item {
	width: 32%;
}

.assistant-plan__text {
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.assistant-plan__status-label {
	position: absolute;
	width: 1px;
	height: 1px;
	overflow: hidden;
	clip-path: inset(50%);
	white-space: nowrap;
}
</style>
