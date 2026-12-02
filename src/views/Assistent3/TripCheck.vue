<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import TripForm from './TripForm.vue'
import {
	ROLES, TITLES, advanceTrial, checkPlan, copyPlan, createTrial, getTrialProblem,
	type IChange, type IIssue, type IPlan, type ITransition, type ITrial, type Stage,
} from './TripModel'

const props = defineProps<{ plan: IPlan; complete: boolean }>()
const trial = defineModel<ITrial | null>('trial', { required: true })
const emit = defineEmits<{ change: [change: IChange]; edit: [stage: Stage]; finish: [] }>()
const issues = computed(() => checkPlan(props.plan))
const blocking = computed(() => issues.value.filter(item => item.blocking))
const problem = ref('')
watch(() => props.plan, () => { problem.value = '' })
const passed = computed(() => trial.value?.at === 'done')
const ready = computed(() => passed.value && !blocking.value.length)

function fix(issue: IIssue, upfront = false) {
	const next = copyPlan(props.plan)
	let title = ''
	let effects: string[] = []
	if (issue.field) {
		const field = issue.field
		const at = upfront ? 'submit' : issue.stage
		const stage = next.stages[at]
		stage.access[field] = 'write'
		if (!stage.required.includes(field)) stage.required.push(field)
		const label = next.fields.find(item => item.id === field)!.label
		title = upfront ? 'Запрашивать при подаче' : 'Разрешить ввод на этапе'
		effects = [
			'На этапе «' + TITLES[at] + '» роль «' + ROLES[stage.role] + '» сможет заполнить поле «' + label + '».',
			'Перейти дальше с пустым полем будет невозможно.',
		]
	} else if (issue.id === 'cycle') {
		next.approvalReturns = false
		title = 'Исправить переход после согласования'
		effects = ['Действие «Согласовать» поведёт на этап «' + TITLES[next.expenses ? 'expenses' : 'done'] + '».',
			'Вернуть заявку автору по-прежнему можно отдельным действием.']
	} else return
	emit('change', { title, effects, next })
}

function act(edge: ITransition) {
	if (!trial.value) return
	problem.value = getTrialProblem(props.plan, trial.value, edge)
	if (!problem.value) advanceTrial(props.plan, trial.value, edge)
}

function start() {
	trial.value = createTrial()
	problem.value = ''
}
</script>

<template lang="pug">
.check-layout
	section.trip-panel
		.trip-caption
			q-icon(name='mdi-source-branch-check' size='18px')
			span По текущему маршруту
		h2.trip-heading Автопроверка
		p(v-if='!issues.length').success-line
			q-icon(name='mdi-check-circle-outline')
			| Ошибок и предупреждений нет
		article.issue(v-for='issue in issues' :key='issue.id')
			.issue-kind(:class='{ warning: !issue.blocking }') {{ issue.blocking ? 'Ошибка' : 'Предупреждение' }} · {{ TITLES[issue.stage] }}
			p {{ issue.message }}
			template(v-if='issue.field')
				q-btn(
					flat
					dense
					no-caps
					color='primary'
					label='Разрешить ввод на этапе'
					@click='fix(issue)'
				)
				q-btn(
					v-if='issue.stage !== "submit"'
					flat
					dense
					no-caps
					color='primary'
					label='Запрашивать при подаче'
					@click='fix(issue, true)'
				)
			q-btn(
				v-if='issue.id === "cycle"'
				flat
				dense
				no-caps
				color='primary'
				label='Изменить переход после согласования'
				@click='fix(issue)'
			)
			q-btn(
				flat
				dense
				no-caps
				color='primary'
				icon='mdi-pencil-outline'
				label='Исправить вручную'
				@click='emit("edit", issue.stage)'
			)
		.small(v-if='issues.length') {{ blocking.length ? 'Для завершения настройки исправьте ошибки.' : 'Предупреждения оставлены на ваше усмотрение.' }}
	section.trip-panel
		.trip-caption
			q-icon(name='mdi-account-switch-outline' size='18px')
			span По ролям участников
		h2.trip-heading Пробная заявка
		template(v-if='!trial')
			p Подайте заявку на поездку в Казань. Затем примите решение от лица согласующего. Можно вернуть заявку автору с замечанием и пройти доработку.
			q-btn(
				unelevated
				no-caps
				color='primary'
				icon='mdi-play-outline'
				label='Начать пробный проход'
				@click='start'
			)
		template(v-else)
			TripForm(v-if='trial.at !== "done"' :key='trial.at' :plan='plan' :stage='trial.at' :role='plan.stages[trial.at].role' :trial='trial' interactive task
				@input='(id, value) => { if (trial) trial.values[id] = value; problem = "" }'
				@comment='value => { if (trial) trial.comment = value; problem = "" }' @act='act')
			p.issue-kind.q-mt-sm(v-if='problem' role='alert') {{ problem }}
			p.success-line(v-if='passed')
				q-icon(name='mdi-check-circle-outline')
				| Заявка прошла маршрут до конца
			q-expansion-item.q-mt-md(
				v-if='trial.history.length'
				dense
				icon='mdi-history'
				label='Пройденные действия'
				:default-opened='passed'
			)
				ol.trial-history
					li(v-for='(entry, index) in trial.history' :key='index') {{ entry }}
		.trip-actions(v-if='trial')
			q-btn(
				v-if='!complete'
				unelevated
				no-caps
				color='primary'
				:disable='!ready'
				label='Завершить настройку'
				@click='emit("finish")'
			)
			strong.success-line(v-else) Настройка завершена
			q-btn(
				v-if='passed && !complete'
				flat
				no-caps
				color='primary'
				label='Пройти ещё раз'
				@click='start'
			)
		p.small.q-mt-sm(v-if='passed && blocking.length') Пробный проход завершён. В других вариантах маршрута остались ошибки.
</template>

<style scoped lang="scss">
.check-layout {
	display: grid;
	grid-template-columns: minmax(255px, .82fr) minmax(0, 1.4fr);
	gap: 16px;
	align-items: start;
}

.issue {
	padding-bottom: 12px;
	margin-bottom: 14px;
	border-bottom: 1px solid var(--trip-line);
}

.issue p {
	margin: 6px 0;
}

.issue-kind {
	font-weight: 600;
	color: var(--q-negative);
}

.issue-kind.warning {
	color: #825306;
}

.success-line {
	display: flex;
	align-items: center;
	gap: 8px;
	color: var(--q-positive);
}

.trial-history {
	padding-inline-start: 28px;
}

@media (max-width: 860px) { .check-layout { grid-template-columns: 1fr; } }
</style>
