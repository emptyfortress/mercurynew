<script setup lang="ts">
import { computed, ref } from 'vue'
import { useStorage } from '@vueuse/core'
import Assistant2Dataset from '@/components/Assistant2Dataset.vue'
import Assistant2ProcessDiagram from '@/components/Assistant2ProcessDiagram.vue'
import MdiApplicationBracesOutline from '@/components/icons/MdiApplicationBracesOutline.vue'

type Stage = 'ask' | 'draft' | 'done'

type DraftItem = {
	id: string
	text: string
	added: boolean
}

type Session = {
	stage: Stage
	withExpenses: boolean
	highlightChanges: boolean
	answerText: string
}

const applications = useStorage('assistant2-applications', [
	{ id: 'business-trips', name: 'Командировки' },
])
const session = useStorage<Session>('assistant2-session', {
	stage: 'ask',
	withExpenses: false,
	highlightChanges: false,
	answerText: '',
})

const splitter = ref(22)
const customAnswer = ref('')
const selectedId = applications.value[0]?.id

const fieldItems = computed(() => withExpenseItems([
	{ id: 'employee', text: 'Сотрудник', added: false },
	{ id: 'place', text: 'Место поездки', added: false },
	{ id: 'purpose', text: 'Цель', added: false },
	{ id: 'dates', text: 'Даты', added: false },
	{ id: 'files', text: 'Вложения', added: false },
], [
	{ id: 'advance', text: 'Сумма аванса', added: true },
	{ id: 'report', text: 'Отчёт о расходах', added: true },
]))

const roleItems = computed(() => withExpenseItems([
	{ id: 'employee', text: 'Сотрудник заполняет заявку', added: false },
	{ id: 'manager', text: 'Руководитель согласует', added: false },
], [
	{ id: 'accountant', text: 'Бухгалтер проверяет расходы', added: true },
]))

const routeItems = computed(() => {
	const send = { id: 'send', text: 'Сотрудник отправляет заявку руководителю', added: false }
	const back = { id: 'return', text: 'При возврате сотрудник получает уведомление', added: false }
	if (!session.value.withExpenses) return [send, back]
	return [
		send,
		{ id: 'accountant', text: 'После руководителя заявку проверяет бухгалтер', added: true },
		back,
	]
})

const planItems = computed(() => withExpenseItems([
	{ id: 'card', text: 'Настроить карточку «Командировка».', added: false },
	{ id: 'roles', text: 'Сотрудник заполняет заявку, руководитель согласует.', added: false },
	{ id: 'route', text: 'Направлять заявку руководителю и возвращать на доработку.', added: false },
	{ id: 'registry', text: 'В реестре показать сотрудника, даты и статус.', added: false },
], [
	{ id: 'advance', text: 'Добавить сумму аванса и отчёт о расходах.', added: true },
	{ id: 'accountant', text: 'После руководителя заявку проверяет бухгалтер.', added: true },
]))

function withExpenseItems(base: DraftItem[], extra: DraftItem[]) {
	return session.value.withExpenses ? [...base, ...extra] : base
}

function acceptAnswer(text: string, withExpenses: boolean) {
	session.value.answerText = text
	session.value.withExpenses = withExpenses
	session.value.highlightChanges = false
	session.value.stage = 'draft'
	customAnswer.value = ''
}

function acceptCustomAnswer() {
	const text = customAnswer.value.trim()
	if (!text) return
	acceptAnswer(text, true)
}

function applyExpenseEdit() {
	session.value.withExpenses = true
	session.value.highlightChanges = true
}

function assemble() {
	session.value.stage = 'done'
}

function backToDraft() {
	session.value.stage = 'draft'
}

function marked(item: DraftItem) {
	return item.added && session.value.highlightChanges
}
</script>

<template lang="pug">
q-page(padding)
	h1.assistant2-title.text-h6.text-center ИИ-помощник
	q-splitter.assistant2-layout(v-model='splitter' :limits='[15, 40]')
		template(v-slot:before='')
			.assistant2-apps.column.full-height
				.assistant2-apps__list.col.scroll
					q-list(dense)
						q-item.assistant2-apps__item(
							v-for='application in applications'
							:key='application.id'
							:active='application.id === selectedId'
							active-class='assistant2-apps__item_selected'
							clickable
						)
							q-item-section.assistant2-apps__icon(side)
								q-icon(color='primary' size='20px')
									MdiApplicationBracesOutline
							q-item-section
								q-item-label.ellipsis {{ application.name }}
		template(v-slot:after='')
			.assistant2-editor.full-height.q-pa-md.scroll
				.assistant2-editor__application
					q-icon(color='secondary' size='2.2rem')
						MdiApplicationBracesOutline
					div
						.assistant2-editor__type.text-overline Приложение
						h2.assistant2-editor__name Командировки
				template(v-if="session.stage === 'ask'")
					.assistant2-thread.q-mt-md
						article.assistant2-message
							.assistant2-message__role Пользователь
							p.q-mb-none Собери приложение для подачи и согласования заявок на командировку.
						article.assistant2-message
							.assistant2-message__role Ассистент
							p.q-mb-none Нужно ли учитывать аванс и расходы после поездки?
					.column.items-start.q-gutter-sm.q-mt-md
						q-btn(
							unelevated no-caps color='primary'
							label='Да, учитывать аванс и расходы'
							@click="acceptAnswer('Да, учитывать аванс и расходы', true)"
						)
						q-btn(
							outline no-caps color='primary'
							label='Нет, только согласование заявки'
							@click="acceptAnswer('Нет, только согласование заявки', false)"
						)
					q-form.assistant2-custom.q-mt-md(@submit.prevent='acceptCustomAnswer')
						q-input(
							v-model='customAnswer'
							outlined autogrow bg-color='white'
							label='Свой ответ'
							placeholder='Любой свой текст будет прочитан как учёт расходов'
						)
						q-btn.q-mt-sm(
							unelevated no-caps color='primary' label='Ответить' type='submit'
							:disable='!customAnswer.trim()'
						)
				template(v-else-if="session.stage === 'draft'")
					.assistant2-thread.q-mt-md
						article.assistant2-message
							.assistant2-message__role Пользователь
							p.q-mb-none {{ session.answerText }}
						article.assistant2-message
							.assistant2-message__role Ассистент
							p.q-mb-none Собрала черновик: карточка, роли, маршрут и реестр.
						template(v-if='session.highlightChanges')
							article.assistant2-message
								.assistant2-message__role Пользователь
								p.q-mb-none Добавь учёт расходов
							article.assistant2-message
								.assistant2-message__role Ассистент
								p.q-mb-none
									| Добавила сумму аванса, отчёт о расходах и шаг проверки бухгалтером.
					.row.q-gutter-sm.q-mt-md
						q-btn(
							flat no-caps color='primary' label='Изменить'
							:disable='session.highlightChanges'
							@click='applyExpenseEdit'
						)
						q-btn(unelevated no-caps color='primary' label='Собрать приложение' @click='assemble')
					.assistant2-draft.q-mt-lg
						section
							h3.text-h6.q-mt-none.q-mb-sm План
							ul.assistant2-list
								li(v-for='item in planItems' :key='item.id')
									span {{ item.text }}
									q-badge.q-ml-sm(
										v-if='marked(item)' color='green' label='добавлено'
									)
						section.q-mt-md
							h3.text-h6.q-mt-none.q-mb-sm Карточка
							ul.assistant2-list
								li(v-for='item in fieldItems' :key='item.id')
									span {{ item.text }}
									q-badge.q-ml-sm(
										v-if='marked(item)' color='green' label='добавлено'
									)
						section.q-mt-md
							h3.text-h6.q-mt-none.q-mb-sm Роли
							ul.assistant2-list
								li(v-for='item in roleItems' :key='item.id')
									span {{ item.text }}
									q-badge.q-ml-sm(
										v-if='marked(item)' color='green' label='добавлено'
									)
						.q-mt-md
							Assistant2ProcessDiagram(
								:with-expenses='session.withExpenses'
								:highlight-changes='session.highlightChanges'
							)
							p.q-mt-sm.q-mb-none(v-if='session.highlightChanges && session.withExpenses')
								q-badge.q-mr-sm(color='green' label='добавлено')
								span Шаг «Проверка бухгалтером»
						section.q-mt-md
							ul.assistant2-list.q-mb-sm
								li(v-for='item in routeItems' :key='item.id')
									span {{ item.text }}
									q-badge.q-ml-sm(
										v-if='marked(item)' color='green' label='добавлено'
									)
							Assistant2Dataset(
								:with-expenses='session.withExpenses'
								:highlight-changes='session.highlightChanges'
							)
				template(v-else='')
					section.q-mt-md
						h3.text-h6.q-my-none Приложение собрано
						p.q-mt-sm.q-mb-md
							| «Командировки» собраны по черновику. Состав ниже, на этом же экране.
						h4.text-subtitle1.q-mb-xs Карточка
						ul.assistant2-list
							li(v-for='item in fieldItems' :key='item.id') {{ item.text }}
						h4.text-subtitle1.q-mt-md.q-mb-xs Роли
						ul.assistant2-list
							li(v-for='item in roleItems' :key='item.id') {{ item.text }}
						h4.text-subtitle1.q-mt-md.q-mb-xs Маршрут
						ul.assistant2-list
							li(v-for='item in routeItems' :key='item.id') {{ item.text }}
						h4.text-subtitle1.q-mt-md.q-mb-xs Реестр
						p.q-my-none
							| {{ session.withExpenses
							| ? 'Сотрудник, город, даты, статус, аванс'
							| : 'Сотрудник, город, даты, статус' }}
						q-btn.q-mt-md(
							flat no-caps color='primary' label='К черновику' @click='backToDraft'
						)
</template>

<style scoped lang="scss">
.assistant2-title {
	margin: 0;
}

.assistant2-layout {
	height: calc(100dvh - 180px);
	min-height: 240px;
}

.assistant2-apps {
	margin-right: 0.5rem;
}

.assistant2-apps__list {
	min-height: 0;
}

.assistant2-apps__item {
	min-height: 32px;
	padding: 4px 8px;
}

.assistant2-apps__item_selected {
	background: var(--dvviolet);
	color: var(--dark2);
}

.assistant2-apps__icon {
	padding-right: 0.5rem;
}

.assistant2-editor {
	margin-left: 0.5rem;
	border: 1px solid var(--my-border-color);
	background: var(--bg-panel);
}

.assistant2-editor__application {
	display: grid;
	grid-template-columns: auto minmax(0, 1fr);
	align-items: center;
	column-gap: 0.7rem;
}

.assistant2-editor__type {
	color: $blue-grey-6;
	line-height: 1;
}

.assistant2-editor__name {
	margin: 0;
	font-size: 1rem;
	font-weight: 600;
	line-height: 1.5;
	text-transform: uppercase;
}

.assistant2-thread {
	display: flex;
	flex-direction: column;
	gap: 0.75rem;
	max-width: 46rem;
}

.assistant2-message {
	padding: 0.75rem 1rem;
	border: 1px solid var(--my-border-color);
	border-radius: var(--rad);
	background: white;
}

.assistant2-message__role {
	margin-bottom: 0.25rem;
	font-size: 0.75rem;
	font-weight: 600;
	color: $blue-grey-6;
}

.assistant2-custom {
	max-width: 36rem;
}

.assistant2-draft {
	max-width: 64rem;
}

.assistant2-list {
	margin: 0;
	padding-left: 1.2rem;
}
</style>
