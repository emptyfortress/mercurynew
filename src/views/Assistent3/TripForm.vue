<script setup lang="ts">
import { computed } from 'vue'
import { ROLES, TITLES, getTransitions, type IPlan, type ITransition, type ITrial, type Role, type Stage } from './TripModel'

const props = defineProps<{
	plan: IPlan; stage: Stage; role: Role; trial: ITrial; interactive?: boolean; task?: boolean
}>()
const emit = defineEmits<{
	input: [id: string, value: string]; comment: [value: string]; act: [edge: ITransition]
}>()
const owner = computed(() => props.plan.stages[props.stage].role === props.role)
const setting = computed(() => props.plan.stages[props.stage])
const fields = computed(() => props.plan.fields.filter(field =>
	(props.plan.expenses || field.id !== 'actual') &&
	['read', 'write'].includes(setting.value.access[field.id])
))
const taskTitles = {
	submit: 'Подготовить заявку', review: 'Согласовать поездку',
	revise: 'Исправить заявку', expenses: 'Проверить расходы',
}
</script>

<template lang="pug">
article.role-form
	header.role-header
		.trip-caption
			q-icon(
				:name='task && owner ? "mdi-clipboard-check-outline" : "mdi-file-document-outline"'
				size='18px'
			)
			span {{ task && owner ? 'Задание' : 'Документ' }} · {{ ROLES[role] }}
		h3.trip-heading {{ task && owner ? taskTitles[stage] : 'Заявка на командировку' }}
		.small {{ TITLES[stage] }} · {{ trial.values.city || 'Место поездки ещё не указано' }}
	.form-body
		p(v-if='task && !owner') На этом этапе задание выполняет {{ ROLES[setting.role].toLowerCase() }}. Вам доступна заявка для просмотра.
		div.note(v-if='trial.comment && stage !== "review"')
			strong Замечание согласующего
			div {{ trial.comment }}
		.form-grid
			template(v-for='field in fields' :key='field.id')
				q-input(
					v-if='owner && setting.access[field.id] === "write"'
					:model-value='trial.values[field.id] || ""' :type='field.type'
					:label='field.label + (setting.required.includes(field.id) ? " *" : "")'
					:readonly='!interactive' :min='field.type === "number" ? 0 : undefined'
					outlined dense stack-label :placeholder='interactive ? "Введите значение" : "Доступно для ввода"'
					@update:model-value='emit("input", field.id, String($event ?? ""))'
				)
				.read-field(v-else)
					.small {{ field.label }}{{ setting.required.includes(field.id) ? ' *' : '' }}
					div {{ trial.values[field.id] || 'Не заполнено' }}
		template(v-if='owner && task')
			q-input.q-mt-md(
				v-if='stage === "review"'
				:model-value='trial.comment'
				:readonly='!interactive'
				outlined
				dense
				autogrow
				label='Комментарий при возврате'
				@update:model-value='emit("comment", String($event ?? ""))'
			)
			.trip-actions(v-if='interactive')
				q-btn(
					v-for='(edge, index) in getTransitions(plan, stage)'
					:key='edge.label'
					:outline='index > 0'
					:unelevated='index === 0'
					no-caps
					color='primary'
					:label='edge.label'
					@click='emit("act", edge)'
				)
			.small.q-mt-md(v-else) Доступные действия · {{ getTransitions(plan, stage).map(item => item.label).join(' / ') }}
</template>

<style scoped lang="scss">
.role-form {
	min-width: 0;
	background: white;
	border: 1px solid var(--trip-line);
	border-radius: 8px;
	overflow: hidden;
}

.role-header {
	padding: 18px 22px;
	background: var(--trip-tint);
}

.role-header .trip-heading {
	margin-bottom: 4px;
}

.form-body {
	padding: 20px;
}

.form-grid {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(180px, 100%), 1fr));
	gap: 16px;
}

.read-field {
	align-self: center;
	overflow-wrap: anywhere;
}

.note {
	padding: 10px 12px;
	background: #fff4d9;
	margin-bottom: 14px;
	border-radius: 5px;
}

</style>
