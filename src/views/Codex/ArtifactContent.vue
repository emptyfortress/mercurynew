<script setup lang="ts">
import { computed, ref } from 'vue'
import AssistantProcessDiagram from '@/components/AssistantProcessDiagram.vue'
import {
	ROLES,
	TITLES,
	TripForm,
	checkPlan,
	createPlan,
	createTrial,
	getStages,
	type IIssue,
	type Role,
	type Stage,
} from '@/views/Assistent3'
import type { ArtifactId } from './Artifacts'

defineProps<{ artifactId: ArtifactId }>()
const artifactTypes = [
	{ label: 'Ссылка', icon: 'mdi-link-variant' },
	{ label: 'Файлы', icon: 'mdi-file-multiple-outline' },
	{ label: 'Страница', icon: 'mdi-text-box-outline' },
	{ label: 'TODO', icon: 'mdi-format-list-checks' },
]
const plan = createPlan()
plan.goal = 'Подавать и согласовывать заявки на командировки и проверять расходы после поездки.'
plan.expenses = true
plan.stages.revise.access.cost = 'write'
plan.stages.expenses.required = ['actual']

const stages = getStages(plan)
const participants = [...new Set(stages.map((stage) => plan.stages[stage].role))]
const responsibilities: Partial<Record<Role, string>> = {
	author: 'Подаёт заявку, вносит правки по замечанию и отправляет её повторно.',
	manager: 'Согласует поездку или возвращает заявку автору с комментарием.',
	accountant: 'Проверяет и подтверждает фактические расходы после поездки.',
}
const assignmentRules: Record<Stage, string> = {
	submit: 'Автором заявки становится сотрудник, который её создал.',
	review: 'Задание назначается непосредственному руководителю автора заявки.',
	revise: 'Заявка возвращается тому же сотруднику, который её подал.',
	expenses: 'После согласования задание получает бухгалтер подразделения автора.',
}

const selectedStage = ref<Stage>('submit')
const stageOptions = stages.map((value) => ({ value, label: TITLES[value] }))
const trial = computed(() => {
	const sample = createTrial()
	sample.at = selectedStage.value
	sample.values.cost = '35000'
	if (sample.at === 'expenses') sample.values.actual = '32600'
	if (sample.at === 'revise') sample.comment = 'Уточните цель поездки и плановую стоимость.'
	return sample
})
const issues = ref<IIssue[] | null>(null)

function runChecks() {
	issues.value = checkPlan(plan)
}
</script>

<template lang="pug">
.codex-artifacts__content.q-pa-md
	.codex-artifacts__tiles(v-if='artifactId === "create"')
		q-card.codex-artifacts__tile(v-for='type in artifactTypes' :key='type.label')
			q-card-section.column.items-start.q-gutter-y-sm
				q-icon(:name='type.icon' color='primary' size='24px' aria-hidden='true')
				div.text-weight-medium {{ type.label }}
	section(v-else-if='artifactId === "specification"')
		p {{ plan.goal }}
		h3.codex-artifacts__heading Маршрут заявки
		ol.codex-artifacts__steps
			li Сотрудник заполняет и отправляет заявку руководителю.
			li Руководитель согласует заявку или возвращает её с комментарием.
			li При возврате сотрудник исправляет заявку и отправляет её тому же руководителю.
			li После поездки бухгалтер подтверждает фактические расходы, и заявка завершается.
		h3.codex-artifacts__heading Данные заявки
		ul.codex-artifacts__steps
			li(v-for='field in plan.fields' :key='field.id') {{ field.label }}
		p.q-mb-none При подаче обязательны место, дата выезда и цель поездки.
			|  При доработке сотрудник заполняет плановую стоимость,
			|  а при проверке бухгалтер указывает фактические расходы.
	section(v-else-if='artifactId === "plan"')
		p Карточка заявки хранит данные поездки. Маршрут назначает задания,
			|  а формы показывают данные карточки с учётом этапа и роли.
		ol.codex-artifacts__steps
			li Создать карточку заявки с полями поездки и расходов.
			li Настроить маршрут с согласованием, возвратом и повторной отправкой.
			li Настроить назначение заданий руководителю и бухгалтеру подразделения.
			li Подготовить формы по этапам и задать обязательность и доступность полей.
			li Проверить прямой маршрут и возврат на доработку до завершения заявки.
	AssistantProcessDiagram.codex-artifacts__diagram(
		v-else-if='artifactId === "diagram"'
		preview
	)
	dl.codex-artifacts__definitions(v-else-if='artifactId === "roles"')
		template(v-for='role in participants' :key='role')
			dt {{ ROLES[role] }}
			dd {{ responsibilities[role] }}
	dl.codex-artifacts__definitions(v-else-if='artifactId === "rules"')
		template(v-for='stage in stages' :key='stage')
			dt {{ TITLES[stage] }} · {{ ROLES[plan.stages[stage].role] }}
			dd {{ assignmentRules[stage] }}
	section(v-else-if='artifactId === "forms"')
		q-select.q-mb-md(
			v-model='selectedStage'
			:options='stageOptions'
			label='Этап'
			outlined dense emit-value map-options
		)
		TripForm(
			:plan='plan'
			:stage='selectedStage'
			:role='plan.stages[selectedStage].role'
			:trial='trial'
			task
		)
	section(v-else-if='artifactId === "debug"')
		p Проверка выявляет недоступные обязательные поля, цикл без выхода
			|  и совпадение ролей автора и согласующего.
		q-btn(
			outline no-caps color='primary'
			icon='mdi-play-outline' label='Проверить спецификацию'
			@click='runChecks'
		)
		.q-mt-md(v-if='issues' role='status')
			q-banner.codex-artifacts__result.rounded-borders(v-if='!issues.length' dense)
				template(v-slot:avatar='')
					q-icon(name='mdi-check-circle-outline' color='positive')
				| Проверка пройдена. Замечаний нет.
			q-list(v-else='' separator)
				q-item(v-for='issue in issues' :key='issue.id')
					q-item-section
						q-item-label(:class='issue.blocking ? "text-negative" : "text-warning"')
							| {{ issue.blocking ? 'Ошибка' : 'Предупреждение' }}
						q-item-label {{ issue.message }}
</template>

<style scoped lang="scss">
.codex-artifacts__heading {
	margin: 0;
	font-size: 1rem;
	font-weight: 600;
	line-height: 1.5;
}

.codex-artifacts__content {
	line-height: 1.55;
}

.codex-artifacts__tiles {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(8rem, 100%), 1fr));
	gap: 12px;
	max-width: 40rem;
}

.codex-artifacts__tile {
	border-radius: var(--rad);
	background: var(--bgLight);
	box-shadow: none;
}

.no-touch .codex-artifacts__tile:hover {
	background: white;
	outline: 1px solid var(--q-primary);
	box-shadow: var(--shad);
	cursor: pointer;
}

.codex-artifacts__steps {
	display: grid;
	gap: 8px;
	margin: 8px 0 16px;
	padding-inline-start: 24px;
}

.codex-artifacts__definitions {
	display: grid;
	gap: 4px;
	margin: 0;
}

.codex-artifacts__definitions dt {
	font-weight: 600;
}

.codex-artifacts__definitions dd {
	margin: 0 0 12px;
}

.codex-artifacts__result {
	background: var(--bgLight);
}

.codex-artifacts__content :deep(.trip-heading) {
	margin: 4px 0;
	font-size: 1rem;
	font-weight: 600;
	line-height: 1.5;
}
</style>
