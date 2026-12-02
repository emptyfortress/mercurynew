<script setup lang="ts">
import { computed, ref } from 'vue'
import type { IPlan } from './TripModel'

const props = defineProps<{ plan: IPlan; confirmed: boolean }>()
const emit = defineEmits<{ confirm: [goal: string, expenses: boolean] }>()
const goal = ref(props.plan.goal)
const editingGoal = ref(!goal.value)
const expenses = ref<boolean | null>(props.confirmed ? props.plan.expenses : null)
const suggestion = 'Сотрудник подаёт заявку на командировку и видит решение по своей поездке.'
const summary = computed(() => expenses.value
	? 'После согласования бухгалтер проверяет расходы по поездке.'
	: 'Работа с заявкой заканчивается решением согласующего.')
</script>

<template lang="pug">
.idea-layout
	section.trip-panel
		.trip-caption
			q-icon(name='mdi-creation' size='18px')
			span Вопрос агента
		template(v-if='editingGoal')
			h2.trip-heading Какую задачу должно решать приложение?
			q-input(
				v-model='goal'
				outlined
				autogrow
				label='Цель приложения'
				placeholder='Что должно стать проще для сотрудника?'
			)
			q-btn.q-mt-sm(
				flat
				dense
				no-caps
				color='primary'
				icon='mdi-text-short'
				label='Подставить пример про командировки'
				@click='goal = suggestion'
			)
			.trip-actions
				q-btn(
					unelevated
					no-caps
					color='primary'
					label='Ответить'
					:disable='!goal.trim()'
					@click='editingGoal = false'
				)
		template(v-else)
			h2.trip-heading Когда заканчивается работа с командировкой?
			.idea-options
				q-btn(
					v-for='option in [{ value: false, label: "После согласования заявки" }, { value: true, label: "После проверки расходов" }]'
					:key='String(option.value)' :outline='expenses !== option.value' :unelevated='expenses === option.value'
					color='primary' no-caps align='left' :icon='expenses === option.value ? "mdi-check-circle" : "mdi-circle-outline"'
					:label='option.label' @click='expenses = option.value'
				)
			q-btn.q-mt-md(
				flat
				dense
				no-caps
				color='primary'
				icon='mdi-arrow-left'
				label='Вернуться к цели'
				@click='editingGoal = true'
			)
	aside.trip-panel.idea-summary
		.trip-caption
			q-icon(name='mdi-text-box-outline' size='18px')
			span Замысел приложения
		h2.trip-heading Командировки
		p {{ goal.trim() || 'Здесь появится краткое описание по вашим ответам.' }}
		p(v-if='expenses !== null') {{ summary }}
		q-btn(
			v-if='expenses !== null && !editingGoal' no-caps unelevated color='primary' icon-right='mdi-arrow-right'
			label='Перейти к участникам и этапам' @click='emit("confirm", goal.trim(), expenses)'
		)
</template>

<style scoped lang="scss">
.idea-layout {
	display: grid;
	grid-template-columns: minmax(0, 1.45fr) minmax(280px, 1fr);
	gap: 18px;
	align-items: start;
}
.idea-options {
	display: grid;
	gap: 10px;
}
.idea-options .q-btn {
	padding: 10px 16px;
}
.idea-summary {
	background: var(--trip-tint);
}
@media (max-width: 760px) {
	.idea-layout {
		grid-template-columns: 1fr;
	}

}
</style>
