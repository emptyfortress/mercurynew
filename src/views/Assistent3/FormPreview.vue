<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import TripForm from './TripForm.vue'
import { ROLES, ROLE_OPTIONS, TITLES, createTrial, getStages, type IPlan, type Role, type Stage } from './TripModel'

const props = defineProps<{ plan: IPlan; stage: Stage }>()
const emit = defineEmits<{ select: [id: Stage]; edit: []; check: [] }>()
const compare = ref(false)
const task = ref(true)
const role = ref<Role>(props.plan.stages[props.stage].role)
const other = ref<Role>(role.value === 'author' ? 'manager' : 'author')
const available = computed(() => ROLE_OPTIONS.filter(option => getStages(props.plan)
	.some(id => props.plan.stages[id].role === option.value) || option.value === 'author'))
const others = computed(() => available.value.filter(option => option.value !== role.value))
watch(() => props.stage, step => { role.value = props.plan.stages[step].role })
watch(others, options => {
	if (options.length && !options.some(o => o.value === other.value)) other.value = options[0].value as Role
	if (!options.length) compare.value = false
}, { immediate: true })
const sample = computed(() => {
	const t = createTrial()
	t.values.cost = '35000'
	if (props.stage === 'revise') t.comment = 'Уточните даты поездки и стоимость.'
	return t
})
const stageOptions = computed(() => getStages(props.plan).map(value => ({ value, label: TITLES[value] })))
</script>

<template lang="pug">
section.trip-panel
	h2.trip-heading Формы по ролям
	.preview-tools
		q-select(
			:model-value='stage'
			:options='stageOptions'
			outlined
			dense
			emit-value
			map-options
			label='Этап'
			@update:model-value='emit("select", $event)'
		)
		q-select(
			v-model='role'
			:options='available'
			outlined
			dense
			emit-value
			map-options
			label='Смотреть как'
		)
		q-btn-toggle(
			v-model='task'
			no-caps
			unelevated
			spread
			toggle-color='primary'
			:options='[{ label: "Задание", value: true }, { label: "Документ", value: false }]'
		)
		q-toggle(v-model='compare' :disable='!others.length' label='Сравнить роли')
	.preview-forms(:class='{ paired: compare }')
		div
			.preview-label(v-if='compare') {{ ROLES[role] }}
			TripForm(:plan='plan' :stage='stage' :role='role' :task='task' :trial='sample')
		div(v-if='compare')
			q-select.q-mb-sm(
				v-model='other'
				outlined
				dense
				:options='others'
				emit-value
				map-options
				label='Вторая роль'
			)
			TripForm(:plan='plan' :stage='stage' :role='other' :task='task' :trial='sample')
	.trip-actions
		q-btn(
			outline
			color='primary'
			no-caps
			icon='mdi-pencil-outline'
			label='Настроить этап'
			@click='emit("edit")'
		)
		q-btn(unelevated color='primary' no-caps label='Перейти к проверке' @click='emit("check")')
</template>

<style scoped lang="scss">
.preview-tools {
	display: flex;
	align-items: center;
	gap: 12px;
	flex-wrap: wrap;
	margin-bottom: 18px;
}

.preview-tools > .q-select {
	min-width: 165px;
}

.preview-forms {
	display: grid;
	gap: 14px;
}

.preview-forms.paired {
	grid-template-columns: repeat(2, minmax(0, 1fr));
}

.preview-label {
	display: flex;
	align-items: center;
	min-height: 40px;
	margin-bottom: 8px;
	font-weight: 500;
}

@media (max-width: 760px) { .preview-forms.paired { grid-template-columns: 1fr; } }
</style>
