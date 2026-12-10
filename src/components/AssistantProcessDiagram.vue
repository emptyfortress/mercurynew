<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import {
	Handle,
	MarkerType,
	Position,
	SmoothStepEdge,
	VueFlow,
	getSmoothStepPath,
	useVueFlow,
} from '@vue-flow/core'
import type { Edge, Node } from '@vue-flow/core'
import { Background, Controls, PanelPosition } from '@vue-flow/additional-components'

const props = defineProps<{
	selectStages?: boolean
	preview?: boolean
	inspect?: boolean
	highlightedNode?: string
	focusStage?: boolean
}>()
const emit = defineEmits<{
	next: []
	stageChange: [id?: string]
	inspectNode: [id: string]
}>()
const flowId = useId()
const titleId = flowId + '-process-title'
const { getSelectedNodes } = useVueFlow(flowId)
const canvas = ref<HTMLElement>()
const focusedStage = computed(() => props.focusStage ? props.highlightedNode : undefined)

function getNodeRect(id: string) {
	const bounds = canvas.value?.getBoundingClientRect()
	const node = canvas.value?.querySelector(`[data-id="${CSS.escape(id)}"].vue-flow__node`)
		?.getBoundingClientRect()
	if (!bounds || !node) return

	const left = Math.max(bounds.left, node.left, 0)
	const top = Math.max(bounds.top, node.top, 0)
	const right = Math.min(bounds.right, node.right, window.innerWidth)
	const bottom = Math.min(bounds.bottom, node.bottom, window.innerHeight)
	if (right > left && bottom > top) return { left, top, right, bottom }
}

defineExpose({ getNodeRect })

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
].map((node): Node => {
	if (!props.inspect) return node

	return {
		...node,
		focusable: true,
		class: () => ({
			'assistant-process__stage': node.type !== 'lane',
			'assistant-process__inspectable': true,
			'assistant-process__highlighted': props.highlightedNode === node.id,
			'assistant-process__dimmed': node.type !== 'lane'
				&& !!focusedStage.value && !relatedStages.value.has(node.id),
		}),
		domAttributes: {
			role: 'button',
			'aria-haspopup': 'dialog',
			onKeyup: (event: KeyboardEvent) => {
				if (event.key === 'Enter' || event.key === ' ') emit('inspectNode', node.id)
			},
		},
	}
}))

const processEdges = [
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
] satisfies Edge[]

function isHighlightedEdge({ source, target }: Pick<Edge, 'source' | 'target'>) {
	return source === props.highlightedNode || target === props.highlightedNode
}

const relatedStages = computed(() => new Set([
	focusedStage.value,
	...processEdges.filter(isHighlightedEdge).flatMap(({ source, target }) => [source, target]),
]))

const edges = processEdges.map<Edge>((edge) => ({
	...edge,
	class: () => ({
		'assistant-process__edge_highlighted': isHighlightedEdge(edge),
		'assistant-process__dimmed': !!focusedStage.value && !isHighlightedEdge(edge),
	}),
}))

const defaultEdgeOptions = {
	type: 'smoothstep',
	markerEnd: { type: MarkerType.ArrowClosed, color: 'var(--dark2)' },
	style: { stroke: 'var(--dark2)' },
	zIndex: 1,
	selectable: false,
}
</script>

<template lang="pug">
section(
	:class='{ "assistant-process_selectable": selectStages }'
	:aria-labelledby='titleId'
)
	h3.text-h6.q-mt-none.q-mb-sm(:id='titleId')
		| {{ selectStages ? 'Схема процесса' : 'Согласование командировки' }}
	.assistant-process__canvas(
		ref='canvas'
		:class='{ "assistant-process__canvas_focused": focusedStage }'
	)
		VueFlow(
			:id='flowId'
			v-model:nodes='nodes'
			:edges='edges'
			:default-edge-options='defaultEdgeOptions'
			fit-view-on-init
			:min-zoom='0.2'
			:max-zoom='1.5'
			:nodes-draggable='false'
			:nodes-connectable='false'
			:edges-updatable='false'
			:elements-selectable='selectStages'
			:selection-key-code='null'
			:multi-selection-key-code='null'
			:edges-focusable='!selectStages'
			:delete-key-code='null'
			:zoom-on-scroll='false'
			:prevent-scrolling='false'
			@node-click='props.inspect && emit("inspectNode", $event.node.id)'
		)
			template(v-slot:node-lane='{ data }')
				.assistant-process__lane
					.assistant-process__lane-title {{ data.label }}
			template(v-slot:node-default='{ id, data, sourcePosition }')
				Handle(type='target' :position='Position.Top')
				Handle(v-if="id === 'manager'" id='resubmit' type='target' :position='Position.Left')
				div {{ data.label }}
				Handle(type='source' :position='sourcePosition ?? Position.Bottom')
			template(v-if='inspect' #edge-smoothstep='edge')
				SmoothStepEdge(v-bind='edge')
				path.assistant-process__edge-pulse(
					v-if='focusedStage && isHighlightedEdge(edge)'
					:key='focusedStage'
					:d='getSmoothStepPath(edge)[0]'
					pathLength='1'
					aria-hidden='true'
				)
			Background(:gap='20' :size='1' pattern-color='var(--my-border-color)')
			Controls(:position='PanelPosition.BottomRight' :show-interactive='false')
	.row.justify-start.q-gutter-sm.q-mt-sm(v-if='!selectStages && !preview')
		q-btn(
			flat no-caps color='primary' label='Редактировать'
			:to="{ name: 'processConstructor' }"
		)
		q-btn(unelevated no-caps color='primary' label='Далее' @click="emit('next')")
</template>

<style scoped lang="scss">
.assistant-process__canvas {
	--assistant-process-focus-color: #0891b2;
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

.assistant-process_selectable :deep(.vue-flow__node.selected),
.assistant-process__canvas :deep(.assistant-process__stage.assistant-process__highlighted) {
	background: var(--dvviolet);
	border-color: var(--dark2);
}

.assistant-process__canvas :deep(.assistant-process__inspectable) {
	cursor: pointer;
}

.assistant-process__canvas :deep(.assistant-process__stage),
.assistant-process__canvas :deep(.vue-flow__edge) {
	transition: opacity 180ms ease-out, filter 180ms ease-out;
}

.assistant-process__canvas :deep(.assistant-process__dimmed) {
	opacity: 0.13;
}

.assistant-process__canvas_focused :deep(.assistant-process__stage.assistant-process__highlighted) {
	filter: drop-shadow(0 0 10px var(--assistant-process-focus-color));
}

.assistant-process__canvas :deep(.assistant-process__highlighted .assistant-process__lane-title) {
	background: var(--selection);
}

.assistant-process__canvas :deep(.assistant-process__edge_highlighted .vue-flow__edge-path) {
	stroke-width: 2;
}

.assistant-process__canvas_focused :deep(.assistant-process__edge_highlighted .vue-flow__edge-path) {
	filter: drop-shadow(0 0 3px var(--assistant-process-focus-color));
}

.assistant-process__edge-pulse {
	fill: none;
	stroke: var(--assistant-process-focus-color);
	stroke-width: 3;
	stroke-linecap: round;
	stroke-dasharray: 0.075 0.925;
	filter: drop-shadow(0 0 3px var(--assistant-process-focus-color));
	pointer-events: none;
	opacity: 0;
}

@media (prefers-reduced-motion: no-preference) {
	.assistant-process__edge-pulse {
		animation: assistant-process-edge-travel 1.35s linear infinite;
	}
}

@media (prefers-reduced-motion: reduce) {
	.assistant-process__canvas :deep(.assistant-process__stage),
	.assistant-process__canvas :deep(.vue-flow__edge) {
		transition: none;
	}
}

@keyframes assistant-process-edge-travel {
	0% {
		opacity: 0;
		stroke-dashoffset: 0;
	}

	10%, 80% {
		opacity: 1;
	}

	100% {
		opacity: 0;
		stroke-dashoffset: -1;
	}
}
</style>
