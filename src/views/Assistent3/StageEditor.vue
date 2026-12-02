<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
	ACCESS, ROLE_OPTIONS, ROLES, TITLES, copyPlan, getStages, getTransitions,
	type Access, type IChange, type IField, type IPlan, type Role, type Stage,
} from './TripModel'

const props = defineProps<{ plan: IPlan; stage: Stage }>()
const emit = defineEmits<{ select: [id: Stage]; change: [change: IChange]; preview: []; check: [] }>()
const allFields = ref(false)
const name = ref('')
const editingField = ref('')
const fieldLabel = ref('')
const type = ref<IField['type']>('text')
const roleQuestion = ref(false)
const answering = ref(false)
const answer = ref('')
watch(() => props.stage, () => {
	name.value = ''
	answer.value = ''
	answering.value = false
	roleQuestion.value = false
})
const setting = computed(() => props.plan.stages[props.stage])
const fields = computed(() => props.plan.fields.filter(field => props.plan.expenses || field.id !== 'actual'))
const nextStage = computed(() => {
	const stages = getStages(props.plan)
	return stages[stages.indexOf(props.stage) + 1]
})
const mainStages = computed(() => getStages(props.plan).filter(id => id !== 'revise'))
const accessOptions = Object.entries(ACCESS).map(([value, label]) => ({ value, label }))
const destinations = [
	{ label: 'Дальше по маршруту', value: false }, { label: 'На доработку', value: true },
]
const typeOptions = [
	{ label: 'Текст', value: 'text' }, { label: 'Дата', value: 'date' }, { label: 'Число', value: 'number' },
]
const question = computed(() => ({
	submit: 'Какие данные сотрудник указывает при подаче заявки?',
	review: 'Кто у вас принимает решение по поездке?',
	revise: 'Что автор сможет исправить после возврата?',
	expenses: 'Какие данные нужны для проверки расходов?',
})[props.stage])
const suggestedField = computed(() => ({
	submit: 'Принимающая организация', review: 'Обоснование решения',
	revise: 'Пояснение автора', expenses: 'Номер авансового отчёта',
})[props.stage])

function propose(title: string, effects: string[], edit: (next: IPlan) => void) {
	const next = copyPlan(props.plan)
	edit(next)
	emit('change', { title, effects, next })
}

function renameField(field: IField) {
	const label = fieldLabel.value.trim()
	if (!label || props.plan.fields.some(f => f.label.toLowerCase() === label.toLowerCase())) return
	propose('Переименовать поле', [
		'«' + field.label + '» станет «' + label + '» в общем списке и на формах заявки.',
		'Правила заполнения поля сохранятся.',
	], next => {
		const item = next.fields.find(f => f.id === field.id)
		if (item) item.label = label
	})
	editingField.value = ''
}

function newLabels(text: string) {
	const seen = new Set(props.plan.fields.map(field => field.label.toLowerCase()))
	return text.split(/[,;\n]/).map(label => label.trim()).filter(label => {
		const key = label.toLowerCase()
		if (!key || seen.has(key)) return false
		seen.add(key)
		return true
	})
}

function setRole(role: Role) {
	if (setting.value.role === role) return
	propose('Изменить участника этапа', [
		'Задание «' + TITLES[props.stage] + '» получит ' + ROLES[role].toLowerCase() + '.',
		'Этой роли будут доступны действия и редактируемые поля этапа.',
	], next => { next.stages[props.stage].role = role })
}

function setAccess(field: IField, value: Access) {
	propose('Изменить доступ к полю', [
		'Этап «' + TITLES[props.stage] + '», роль «' + ROLES[setting.value.role] + '».',
		'Поле «' + field.label + '»: ' + ACCESS[setting.value.access[field.id] ?? 'hidden'] + ' → ' + ACCESS[value] + '.',
	], next => { next.stages[props.stage].access[field.id] = value })
}

function setRequired(field: IField, value: boolean) {
	propose('Изменить обязательность поля', [
		'На этапе «' + TITLES[props.stage] + '» поле «' + field.label + '» ' +
			(value ? 'нужно заполнить для перехода дальше.' : 'можно оставить пустым.'),
	], next => {
		const stage = next.stages[props.stage]
		stage.required = stage.required.filter(id => id !== field.id)
		if (value) stage.required.push(field.id)
	})
}

function addFields(text: string, fieldType: IField['type']) {
	const labels = newLabels(text)
	if (!labels.length) return
	const target = props.stage
	propose('Добавить поля на этапе «' + TITLES[target] + '»', [
		'Участник сможет заполнить: ' + labels.join(', ') + '.',
		'Эти поля появятся в общем списке заявки. Доступ на других этапах задаётся отдельно.',
	], next => {
		for (const label of labels) {
			const id = 'field-' + crypto.randomUUID()
			next.fields.push({ id, label, type: fieldType })
			next.stages[target].access[id] = 'write'
		}
	})
}

function setDestination(value: boolean) {
	const to = value ? 'revise' : props.plan.expenses ? 'expenses' : 'done'
	propose('Изменить переход после согласования', [
		'Действие «Согласовать» переведёт заявку на этап «' + TITLES[to] + '».',
		'Действие «Вернуть на доработку» по-прежнему вернёт заявку автору.',
	], next => { next.approvalReturns = value })
}
</script>

<template lang="pug">
.route-layout
	aside.trip-panel.route-nav
		h2.trip-heading Маршрут заявки
		q-list
			template(v-for='(id, index) in mainStages' :key='id')
				.route-link(v-if='index') {{ id === 'review' ? 'После отправки' : plan.approvalReturns ? 'Нет входящего перехода' : 'После согласования' }}
				q-item.route-stop(
					clickable
					:active='stage === id && !allFields'
					@click='allFields = false; emit("select", id)'
				)
					q-item-section(avatar)
						q-icon(name='mdi-circle-small')
					q-item-section
						q-item-label {{ TITLES[id] }}
						q-item-label(caption) {{ ROLES[plan.stages[id].role] }}
			.route-link(v-if='!plan.approvalReturns') Завершение заявки
			q-separator.q-my-sm
			.route-branch {{ plan.approvalReturns ? 'При любом решении согласующего' : 'При возврате согласующим' }}
			q-item.route-stop(
				clickable
				:active='stage === "revise" && !allFields'
				@click='allFields = false; emit("select", "revise")'
			)
				q-item-section(avatar)
					q-icon(name='mdi-arrow-u-left-top')
				q-item-section
					q-item-label Доработка
					q-item-label(caption) {{ ROLES[plan.stages.revise.role] }}
			.route-link Повторная отправка → Согласование
		q-separator.q-my-sm
		q-btn.full-width(
			flat
			no-caps
			color='primary'
			icon='mdi-format-list-bulleted'
			label='Все поля заявки'
			@click='allFields = true'
		)
	section.trip-panel(v-if='allFields')
		h2.trip-heading Все поля заявки
		.field-line(v-for='field in fields' :key='field.id')
			div.row.items-center.justify-between
				strong {{ field.label }}
				q-btn(
					flat
					dense
					no-caps
					color='primary'
					label='Переименовать'
					@click='editingField = field.id; fieldLabel = field.label'
				)
			q-form.row.q-gutter-sm.items-center.q-my-sm(
				v-if='editingField === field.id'
				@submit.prevent='renameField(field)'
			)
				q-input.col(v-model='fieldLabel' outlined dense label='Название поля')
				q-btn(
					type='submit'
					dense
					flat
					no-caps
					color='primary'
					label='Сохранить'
					:disable='!fieldLabel.trim() || fields.some(f => f.label.toLowerCase() === fieldLabel.trim().toLowerCase())'
				)
				q-btn(flat dense no-caps label='Отмена' @click='editingField = ""')
			.small {{ getStages(plan).filter(id => ["write", "read"].includes(plan.stages[id].access[field.id])).map(id => TITLES[id]).join(' · ') || 'Скрыто на всех этапах' }}
	section.trip-panel(v-else)
		.trip-caption Настройка этапа
		h2.trip-heading {{ TITLES[stage] }}
		div.agent-line
			q-icon(name='mdi-creation' size='20px')
			div
				strong {{ question }}
				.q-mt-xs
					q-btn(
						v-if='stage === "review"'
						flat
						dense
						no-caps
						color='primary'
						label='Выбрать согласующего'
						@click='roleQuestion = !roleQuestion'
					)
					q-btn(
						v-else
						flat
						dense
						no-caps
						color='primary'
						:disable='fields.some(f => f.label === suggestedField)'
						:label='"Добавить поле «" + suggestedField + "»"'
						@click='addFields(suggestedField, "text")'
					)
					q-btn(
						v-if='stage !== "review"'
						flat
						dense
						no-caps
						color='primary'
						label='Свой ответ'
						@click='answering = !answering'
					)
				q-form.q-mt-sm(v-if='answering' @submit.prevent='addFields(answer, "text")')
					q-input(
						v-model='answer'
						dense
						outlined
						autogrow
						label='Названия полей через запятую'
						placeholder='Например, Организация, Контактное лицо'
					)
					q-btn.q-mt-sm(
						type='submit'
						dense
						flat
						no-caps
						color='primary'
						label='Предложить поля'
						:disable='!newLabels(answer).length'
					)
				.row.q-gutter-xs(v-if='roleQuestion')
					q-btn(
						v-for='role in ROLE_OPTIONS'
						:key='role.value'
						outline
						dense
						no-caps
						:label='role.label'
						@click='setRole(role.value)'
					)
		q-select.q-my-md(
			:model-value='setting.role'
			:options='ROLE_OPTIONS'
			emit-value
			map-options
			dense
			outlined
			label='Кто выполняет этап'
			@update:model-value='setRole'
		)
		.trip-subtitle Поля на этапе
		.field-line.field-controls(v-for='field in fields' :key='field.id')
			span {{ field.label }}
			q-select(
				:model-value='setting.access[field.id] || "hidden"'
				:options='accessOptions'
				map-options
				emit-value
				dense
				outlined
				label='Доступ'
				@update:model-value='setAccess(field, $event)'
			)
			q-checkbox(
				:model-value='setting.required.includes(field.id)'
				dense
				label='Обязательно'
				@update:model-value='setRequired(field, $event)'
			)
		q-expansion-item.q-my-sm(dense icon='mdi-plus' label='Добавить своё поле')
			q-form.q-pa-sm(@submit.prevent='addFields(name, type)')
				q-input(v-model='name' outlined dense label='Название поля')
				q-select.q-mt-sm(
					v-model='type'
					:options='typeOptions'
					emit-value
					map-options
					outlined
					dense
					label='Тип данных'
				)
				q-btn.q-mt-sm(
					type='submit'
					unelevated
					no-caps
					color='primary'
					label='Добавить'
					:disable='!newLabels(name).length'
				)
		.trip-subtitle Переходы
		p.transition(
			v-for='edge in getTransitions(plan, stage)'
			:key='edge.label'
		) {{ edge.label }} → {{ TITLES[edge.to] }}
		q-select.q-mt-sm(
			v-if='stage === "review"'
			:model-value='plan.approvalReturns'
			:options='destinations'
			emit-value
			map-options
			outlined
			dense
			label='Куда ведёт действие «Согласовать»'
			@update:model-value='setDestination'
		)
		.trip-actions
			q-btn(
				v-if='nextStage'
				unelevated
				no-caps
				color='primary'
				icon-right='mdi-arrow-right'
				:label='TITLES[nextStage]'
				@click='emit("select", nextStage)'
			)
			q-btn(
				:outline='!!nextStage'
				:unelevated='!nextStage'
				no-caps
				color='primary'
				label='Посмотреть форму'
				@click='emit("preview")'
			)
			q-btn(flat no-caps color='primary' label='Перейти к проверке' @click='emit("check")')
</template>

<style scoped lang="scss">
.route-layout {
	display: grid;
	grid-template-columns: minmax(220px, .75fr) minmax(0, 2fr);
	gap: 16px;
	align-items: start;
}

.route-nav {
	padding-inline: 14px;
}

.route-nav .trip-heading {
	padding-inline: 12px;
}

.route-link {
	margin: 2px 0 2px 25px;
	padding: 3px 12px;
	border-left: 1px solid var(--trip-line);
	font-size: 12px;
	color: var(--trip-muted);
}

.route-branch {
	margin: 12px 0 3px 12px;
	font-size: 12px;
	font-weight: 500;
}

.route-stop {
	border-radius: 4px;
}

.route-stop.q-item--active {
	background: var(--trip-tint);
}

.route-stop :deep(.q-item__section--avatar) {
	min-width: 32px;
}

.agent-line {
	display: flex;
	gap: 10px;
	padding: 14px;
	background: var(--trip-tint);
	border-radius: 4px;
	align-items: baseline;
}

.field-line {
	padding: 10px 0;
	border-bottom: 1px solid var(--trip-line);
}

.field-controls {
	display: grid;
	grid-template-columns: minmax(100px, 1fr) minmax(130px, .8fr) auto;
	align-items: center;
	gap: 12px;
}

.transition {
	margin: 4px 0;
}

@media (max-width: 800px) {
	.route-layout {
		grid-template-columns: 1fr;
	}

	.field-controls {
		grid-template-columns: 1fr 1fr;
	}

	.field-controls > span {
		grid-column: 1 / -1;
	}

}
</style>
