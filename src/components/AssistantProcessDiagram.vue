<script setup lang="ts">
import { ref, watch } from 'vue'
import { Handle, MarkerType, Position, useVueFlow, VueFlow } from '@vue-flow/core'
import type { Edge, Node } from '@vue-flow/core'
import { Background, Controls, PanelPosition } from '@vue-flow/additional-components'

const props = defineProps<{ selectStages?: boolean }>()
const emit = defineEmits<{
	next: []
	stageChange: [id?: string]
}>()
const editing = ref(false)
const titleId = props.selectStages ? 'assistant-forms-process-title' : 'assistant-process-title'
const { getSelectedNodes } = useVueFlow()

watch(
	() => getSelectedNodes.value[0]?.id,
	(id) => {
		if (props.selectStages) emit('stageChange', id)
	}
)

const participants = {
	employee: 'Сотрудник',
	manager: 'Руководитель',
	accounting: 'Бухгалтер',
}
const laneWidth = 196
const stageWidth = 172
const lanes = Object.entries(participants).map<Node>(([id, label], index) => ({
	id: 'lane-' + id,
	type: 'lane',
	position: { x: index * (laneWidth - 1), y: 0 },
	width: laneWidth,
	height: 396,
	data: { label },
	draggable: false,
	selectable: false,
	focusable: false,
}))

function createStage(
	id: string,
	label: string,
	participant: keyof typeof participants,
	y: number,
	type = 'default'
): Node {
	return {
		id,
		type,
		position: { x: (laneWidth - stageWidth) / 2, y },
		parentNode: 'lane-' + participant,
		extent: { range: 'parent', padding: [48, 8, 8] },
		width: stageWidth,
		zIndex: 2,
		class: 'assistant-process__stage',
		data: { label },
		sourcePosition: Position.Bottom,
		targetPosition: Position.Top,
	}
}

const nodes = ref<Node[]>([
	...lanes,
	createStage('request', 'Подать заявку', 'employee', 62, 'input'),
	createStage('manager', 'Согласовать заявку', 'manager', 145),
	createStage('accounting', 'Проверить расходы', 'accounting', 228),
	{
		...createStage('revision', 'Доработать заявку', 'employee', 228),
		sourcePosition: Position.Left,
	},
	createStage('approved', 'Заявка согласована', 'employee', 324, 'output'),
])

const edges: Edge[] = [
	{ id: 'request-manager', source: 'request', target: 'manager' },
	{ id: 'manager-accounting', source: 'manager', target: 'accounting', label: 'Согласовано' },
	{ id: 'manager-revision', source: 'manager', target: 'revision', label: 'Нужны правки' },
	{
		id: 'revision-manager',
		source: 'revision',
		target: 'manager',
		targetHandle: 'resubmit',
		label: 'Повторная отправка',
		type: 'smoothstep',
		pathOptions: { offset: 8 },
	},
	{ id: 'accounting-approved', source: 'accounting', target: 'approved' },
]

const defaultEdgeOptions = {
	type: 'smoothstep',
	markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--dark2)' },
	style: { stroke: 'var(--dark2)' },
	zIndex: 1,
	selectable: false,
}

function goNext() {
	editing.value = false
	emit('next')
}
</script>

<template lang="pug">
section(
	:class='{ "assistant-process_selectable": selectStages }'
	:aria-labelledby='titleId'
)
	h3.text-h6.q-mt-none.q-mb-sm(:id='titleId')
		| {{ selectStages ? 'Схема процесса' : 'Согласование командировки' }}
	.assistant-process__canvas
		VueFlow(
			v-model:nodes='nodes'
			:edges='edges'
			:default-edge-options='defaultEdgeOptions'
			fit-view-on-init
			:min-zoom='0.2'
			:max-zoom='1.5'
			:nodes-draggable='editing'
			:nodes-connectable='false'
			:edges-updatable='false'
			:elements-selectable='selectStages'
			:selection-key-code='null'
			:multi-selection-key-code='null'
			:edges-focusable='!selectStages'
			:delete-key-code='null'
			:zoom-on-scroll='false'
			:prevent-scrolling='false'
		)
			template(v-slot:node-lane='{ data }')
				.assistant-process__lane
					.assistant-process__lane-title {{ data.label }}
			template(v-slot:node-default='{ id, data, sourcePosition }')
				Handle(type='target' :position='Position.Top')
				Handle(v-if="id === 'manager'" id='resubmit' type='target' :position='Position.Left')
				div {{ data.label }}
				Handle(type='source' :position='sourcePosition ?? Position.Bottom')
			Background(:gap='20' :size='1' pattern-color='var(--my-border-color)')
			Controls(:position='PanelPosition.BottomRight' :show-interactive='false')
	.row.justify-start.q-gutter-sm.q-mt-sm(v-if='!selectStages')
		q-btn(
			flat no-caps color='primary'
			:label="editing ? 'Готово' : 'Редактировать'"
			@click='editing = !editing'
		)
		q-btn(unelevated no-caps color='primary' label='Далее' @click='goNext')
</template>

<style scoped lang="scss">
.assistant-process__canvas {
	height: clamp(20rem, 49vh, 30rem);
	border: 1px solid var(--my-border-color);
	border-radius: var(--rad);
	background: var(--bgLight);
	overflow: hidden;
}

.assistant-process__canvas :deep(.vue-flow__node-lane) {
	display: block;
	margin: 0;
}

.assistant-process__lane {
	height: 100%;
	border: 1px solid var(--my-border-color);
	background: var(--bgLight);
}

.assistant-process__lane-title {
	padding: 0.625rem 0.5rem;
	border-bottom: 1px solid var(--my-border-color);
	background: var(--bg-panel);
	color: var(--dark2);
	font-weight: 600;
	text-align: center;
}

.assistant-process__canvas :deep(.assistant-process__stage) {
	border-color: var(--my-border-color);
	color: var(--dark2);
	font-size: 0.875rem;
}

.assistant-process_selectable {
	display: flex;
	flex-direction: column;
	height: 100%;
}

.assistant-process_selectable .assistant-process__canvas {
	flex: 1;
	min-height: 0;
}

.assistant-process_selectable :deep(.vue-flow__node.selected) {
	background: var(--dvviolet);
	border-color: var(--dark2);
}
</style>
