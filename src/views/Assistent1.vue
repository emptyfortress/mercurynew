<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useStorage } from '@vueuse/core'
import { uid } from 'quasar'
import AssistantDataset from '@/components/AssistantDataset.vue'
import AssistantProcessDiagram from '@/components/AssistantProcessDiagram.vue'
import AssistantTests from '@/components/AssistantTests.vue'
import PromptDesigner from '@/components/PromptDesigner.vue'
import MdiApplicationBracesOutline from '@/components/icons/MdiApplicationBracesOutline.vue'

const title = 'ИИ-помощник'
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
const splitter = ref(15)
const sidebarOpen = computed(() => splitter.value > 0)
let expandedSplitter = splitter.value

function openProcessDiagram() {
	editingPlan.value = false
	activeTab.value = 'process-diagram'
}

function toggleSidebar() {
	if (sidebarOpen.value) {
		expandedSplitter = splitter.value
		splitter.value = 0
	} else {
		splitter.value = expandedSplitter
	}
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
const applicationFilter = ref<string | null>('')
const normalizedFilter = computed(() => (applicationFilter.value ?? '').trim().toLocaleLowerCase())
const filteredApplications = computed(() =>
	applications.value.filter(({ name }) => name.toLocaleLowerCase().includes(normalizedFilter.value))
)
const applicationsList = ref<HTMLElement | null>(null)
const addMenuOpen = ref(false)
const newApplicationName = ref('')
const deleteApplicationOpen = ref(false)
const applicationToDelete = ref<(typeof applications.value)[number]>()

async function addApplication() {
	const name = newApplicationName.value.trim()
	if (!name) return

	const application = { id: uid(), name }
	applications.value.push(application)
	selectedApplicationId.value = application.id
	addMenuOpen.value = false
	if (!name.toLocaleLowerCase().includes(normalizedFilter.value)) applicationFilter.value = ''

	await nextTick()
	if (applicationsList.value) {
		applicationsList.value.scrollTop = applicationsList.value.scrollHeight
	}
}

function requestApplicationDeletion() {
	if (!selectedApplication.value) return

	applicationToDelete.value = selectedApplication.value
	deleteApplicationOpen.value = true
}

function deleteApplication() {
	if (!deleteApplicationOpen.value || !applicationToDelete.value) return

	const { id } = applicationToDelete.value
	const index = applications.value.findIndex((application) => application.id === id)
	if (index !== -1) {
		applications.value.splice(index, 1)
		if (selectedApplicationId.value === id) {
			const nextApplication = applications.value[index] ?? applications.value[index - 1]
			selectedApplicationId.value = nextApplication?.id
		}
	}
	deleteApplicationOpen.value = false
}
</script>

<template lang="pug">
q-page(padding)
	h1.assistant-title.text-h6.text-center {{ title }}
	q-splitter.assistant-layout(
		v-model='splitter'
		:limits='[0, 55]'
		:disable='!sidebarOpen'
		:separator-style="{ backgroundColor: 'transparent', display: sidebarOpen ? undefined : 'none' }"
	)
		template(v-slot:before='')
			#assistant-applications.assistant-apps.column.full-height(v-show='sidebarOpen')
				q-input.q-mb-sm(
					v-model='applicationFilter'
					placeholder='фильтр'
					title='Фильтр приложений'
					filled dense clearable
				)
					template(v-slot:prepend='')
						q-icon(name='mdi-magnify')
				.assistant-apps__list.col.scroll(ref='applicationsList')
					q-list(dense)
						q-item.assistant-apps__item(
							v-for='application in filteredApplications'
							:key='application.id'
							:active='application.id === selectedApplicationId'
							active-class='assistant-apps__item_selected'
							clickable
							@click='selectedApplicationId = application.id'
						)
							q-item-section.assistant-apps__icon(side)
								q-icon(color='primary' size='20px')
									MdiApplicationBracesOutline
							q-item-section
								q-item-label.ellipsis(:title='application.name') {{ application.name }}
					.q-pa-sm.text-grey-7(v-if='!filteredApplications.length')
						| {{ applications.length ? 'Приложения не найдены' : 'Список приложений пуст' }}
				.row.justify-end.q-pa-sm
					q-btn(round color='primary' icon='mdi-plus' title='Добавить приложение')
						q-menu(
							v-model='addMenuOpen'
							anchor='top right'
							self='bottom right'
							:offset='[0, 8]'
							@before-show="newApplicationName = ''"
						)
							q-form.assistant-add.q-pa-md(@submit.prevent='addApplication')
								q-input(
									v-model='newApplicationName'
									label='Название приложения'
									outlined dense autofocus
								)
								.row.justify-end.q-mt-sm
									q-btn(
										label='Добавить' color='primary' unelevated type='submit'
										:disable='!newApplicationName.trim()'
									)
		template(v-slot:after='')
			.assistant-editor.full-height.q-pa-md.scroll
				.assistant-editor__header.row.items-start
					.assistant-editor__heading.row.items-center.no-wrap
						q-btn(
							flat round dense color='primary'
							:icon="sidebarOpen ? 'mdi-backburger' : 'mdi-forwardburger'"
							:title="sidebarOpen ? 'Свернуть список приложений' : 'Развернуть список приложений'"
							:aria-expanded='sidebarOpen'
							aria-controls='assistant-applications'
							@click='toggleSidebar'
						)
						.assistant-editor__application(v-if='selectedApplication')
							q-icon(color='secondary' size='2.2rem')
								MdiApplicationBracesOutline
							div
								.assistant-editor__type.text-overline Приложение
								h2.assistant-editor__name {{ selectedApplication.name }}
					.assistant-editor__actions.row.items-center.no-wrap
						// q-btn(unelevated no-caps color='green' size='sm' label='Run')
						q-btn.q-ml-xs(unelevated no-caps color='primary' size='sm' label='Создать приложение')
						q-btn.q-ml-xs(flat round color='primary' size='sm' icon='mdi-sync' title='Обновить')
						q-btn.q-ml-xs(
							flat round color='negative' size='sm' icon='mdi-delete-outline'
							title='Удалить приложение' aria-haspopup='dialog'
							:disable='!selectedApplication'
							@click='requestApplicationDeletion'
						)
				q-tabs.assistant-tabs.q-mt-md.text-primary(
					v-model='activeTab'
					align='left'
					dense no-caps mobile-arrows
					indicator-color='primary'
				)
					q-tab(name='prompt-designer' label='Промт дизайнер')
					q-tab(name='plan' label='План')
					q-tab(name='process-diagram' label='Схема процесса')
					q-tab(name='dataset' label='Датасет')
					q-tab(name='forms' label='Формы')
					q-tab(name='tests' label='Тесты')
				q-tab-panels.bg-transparent(
					:model-value='activeTab'
					keep-alive keep-alive-include='process-diagram,dataset,tests'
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
					q-tab-panel.q-px-none(name='dataset')
						AssistantDataset(@next="activeTab = 'forms'")
					q-tab-panel.q-px-none(name='forms')
					q-tab-panel.q-px-none(name='tests')
						AssistantTests
	q-dialog(
		v-model='deleteApplicationOpen'
		backdrop-filter='blur(4px) saturate(150%)'
		aria-labelledby='assistant-delete-application-title'
	)
		q-card.assistant-delete-dialog(v-if='applicationToDelete')
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-card-section
				h3#assistant-delete-application-title.text-h6.q-my-none Удалить приложение?
			q-card-section.q-pt-none
				| Приложение «{{ applicationToDelete.name }}» будет удалено из списка.
			q-card-actions(align='right')
				q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
				q-btn(unelevated no-caps color='negative' label='Удалить' @click='deleteApplication')
</template>

<style scoped lang="scss">
.assistant-title {
	margin: 0;
}

.assistant-layout {
	height: calc(100dvh - 180px);
	min-height: 180px;
}

.assistant-apps {
	margin-right: 0.5rem;
}

.assistant-apps__list {
	min-height: 0;
}

.assistant-apps__item {
	min-height: 32px;
	padding: 4px 8px;
}

.assistant-apps__item_selected {
	background: var(--dvviolet);
	color: var(--dark2);
}

.assistant-apps__icon {
	padding-right: 0.5rem;
}

.assistant-add {
	width: min(280px, calc(100vw - 32px));
}

.assistant-delete-dialog {
	width: 460px;
	max-width: calc(100vw - 48px);
}

.assistant-editor {
	margin-left: 0.5rem;
	border: 1px solid var(--my-border-color);
	background: var(--bg-panel);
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
