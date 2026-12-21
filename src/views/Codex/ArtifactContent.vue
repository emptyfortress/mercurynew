<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import AssistantProcessDiagram from '@/components/AssistantProcessDiagram.vue'
import {
	TITLES,
	TripForm,
	createTrial,
	getStages,
	type Stage,
} from '@/views/Assistent3'
import { diagramArtifact, formsArtifact, type ArtifactId } from './Artifacts'
import type { ApplicationVersion } from './ApplicationVersions'
import { diagramLaneLabels } from './BusinessTripPlan'

const router = useRouter()
const props = defineProps<{ artifactId: ArtifactId; version: ApplicationVersion }>()
const plan = computed(() => props.version.plan)
const emit = defineEmits<{ requestDebug: [] }>()
const selectedStage = defineModel<Stage>('selectedStage', { default: 'submit' })
const artifactTypes = [
	{ label: 'Ссылка', icon: 'mdi-link-variant' },
	{ label: 'Файлы', icon: 'mdi-file-multiple-outline' },
	{ label: 'Страница', icon: 'mdi-text-box-outline' },
	{ label: 'TODO', icon: 'mdi-format-list-checks' },
]
const stageOptions = computed(() => plan.value
	? getStages(plan.value).map(value => ({ value, label: TITLES[value] }))
	: []
)
const trial = computed(() => {
	const sample = createTrial()
	sample.at = selectedStage.value
	sample.values.cost = '35000'
	if (sample.at === 'expenses') sample.values.actual = '32600'
	if (sample.at === 'revise') sample.comment = 'Уточните цель поездки и плановую стоимость.'
	return sample
})
</script>

<template lang="pug">
.codex-artifacts__content.q-pa-md(v-if='plan')
	slot(v-if='artifactId === "specification" || artifactId === "roles"' name='participants')
	.codex-artifacts__tiles(v-if='artifactId === "create"')
		q-card.codex-artifacts__tile(v-for='type in artifactTypes' :key='type.label')
			q-card-section.column.items-start.q-gutter-y-sm
				q-icon(:name='type.icon' color='primary' size='24px' aria-hidden='true')
				div.text-weight-medium {{ type.label }}
	section(v-else-if='artifactId === "specification"')
		p {{ plan.goal }}
		h3.codex-artifacts__heading Маршрут заявки
		ol.codex-artifacts__steps
			li(v-for='step in plan.routeDescription' :key='step') {{ step }}
		h3.codex-artifacts__heading Данные заявки
		ul.codex-artifacts__steps
			li(v-for='field in plan.fields' :key='field.id') {{ field.label }}
		p.q-mb-none {{ plan.fieldDescription }}
	section(v-else-if='artifactId === "plan"')
		p {{ plan.implementationSummary }}
		ol.codex-artifacts__steps
			li(v-for='step in plan.implementationSteps' :key='step') {{ step }}
	AssistantProcessDiagram.codex-artifacts__diagram(
		v-else-if='artifactId === "diagram"'
		:lane-labels='diagramLaneLabels(version.participants)'
		preview horizontal
	)
		template(v-slot:heading-action='')
			q-btn(
				outline no-caps color='primary' label='Редактировать'
				:href='router.resolve({ name: "codex.result", params: { title: diagramArtifact.label } }).href'
				target='_blank' rel='noopener'
			)
	section(v-else-if='artifactId === "forms"')
		.row.items-center.no-wrap.q-mb-md
			q-select.col(
				v-model='selectedStage'
				:options='stageOptions'
				label='Этап'
				outlined dense emit-value map-options
			)
			q-btn.col-auto.q-ml-sm(
				outline no-caps color='primary' label='Редактировать'
				:href='router.resolve({ name: "codex.result", params: { title: formsArtifact.label } }).href'
				target='_blank' rel='noopener'
			)
		TripForm(
			:plan='plan'
			:stage='selectedStage'
			:role='plan.stages[selectedStage].role'
			:trial='trial'
			task
		)
	section(v-else-if='artifactId === "debug"')
		p Пройдите маршрут пробной заявки от подачи до подтверждения расходов.
		q-btn(
			outline no-caps color='primary'
			icon='mdi-play-outline' label='Запустить отладку'
			aria-haspopup='dialog'
			@click='emit("requestDebug")'
		)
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

.codex-artifacts__content :deep(.trip-heading) {
	margin: 4px 0;
	padding-inline: 20px;
	font-size: 1rem;
	font-weight: 600;
	line-height: 1.5;
}
</style>
