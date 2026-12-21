<script setup lang="ts">
import { computed, nextTick, ref, useId, watch } from 'vue'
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
	horizontal?: boolean
	laneLabels?: Record<string, string | undefined>
	showDocumentStates?: boolean
	selectStages?: boolean
	preview?: boolean
	inspect?: boolean
	highlightedNode?: string
	focusStage?: boolean
	focusedDocument?: string
}>()
const emit = defineEmits<{
	next: []
	stageChange: [id?: string]
	inspectNode: [id: string]
	inspectDocument: [id: string, name: string, state: string]
}>()
const flowId = useId()
const titleId = flowId + '-process-title'
const { fitView, getSelectedNodes } = useVueFlow(flowId)
const canvas = ref<HTMLElement>()
const focusedStage = computed(() => props.focusStage ? props.highlightedNode : undefined)
const documentStates = computed(() => props.horizontal && props.inspect && props.showDocumentStates)
const animatedNode = computed(() => (
	documentStates.value ? props.focusedDocument ?? focusedStage.value : focusedStage.value
))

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
const laneWidth = props.horizontal ? 990 : 196
const laneHeight = props.horizontal ? 132 : 396
const stageWidth = 172
const lanes = Object.entries(participants).map<Node>(([id, label], index) => ({
	id: 'lane-' + id,
	type: 'lane',
	position: props.horizontal
		? { x: 0, y: index * (laneHeight - 1) }
		: { x: index * (laneWidth - 1), y: 0 },
	width: laneWidth,
	height: laneHeight,
	data: { label, lane: id },
	draggable: false,
	selectable: false,
	focusable: false,
}))

function createStage(
	id: string,
	label: string,
	participant: keyof typeof participants,
	y: number,
	horizontalX: number,
	type = 'default'
): Node {
	return {
		id,
		type,
		position: props.horizontal
			? { x: horizontalX, y: 45 }
			: { x: (laneWidth - stageWidth) / 2, y },
		parentNode: 'lane-' + participant,
		extent: { range: 'parent', padding: props.horizontal ? [8, 8, 8, 140] : [48, 8, 8] },
		width: stageWidth,
		zIndex: 2,
		class: 'assistant-process__stage',
		data: { label },
		sourcePosition: props.horizontal ? Position.Right : Position.Bottom,
		targetPosition: props.horizontal ? Position.Left : Position.Top,
	}
}

const nodes = ref<Node[]>([
	...lanes,
	createStage('request', 'Подать заявку', 'employee', 62, 148, 'input'),
	createStage('manager', 'Согласовать заявку', 'manager', 145, 360),
	createStage('accounting', 'Проверить расходы', 'accounting', 228, 575),
	{
		...createStage('revision', 'Доработать заявку', 'employee', 228, 575),
		sourcePosition: Position.Left,
		targetPosition: props.horizontal ? Position.Bottom : Position.Top,
	},
	createStage('approved', 'Заявка согласована', 'employee', 324, 799, 'output'),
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

const documents = [
	{ id: 'in-review', label: 'На согласовании', color: '#1755a5', x: 238 },
	{ id: 'in-revision', label: 'На доработке', color: '#92400e', x: 512 },
	{ id: 'is-approved', label: 'Согласована', color: '#07664a', x: 801 },
].map<Node>(({ id, label, color, x }) => ({
	id,
	type: 'document',
	position: { x, y: -64 },
	width: 168,
	height: 40,
	zIndex: 2,
	draggable: false,
	selectable: false,
	focusable: false,
	data: { name: 'Заявка', state: label, color },
}))

watch(documentStates, async (visible, wasVisible) => {
	if (!visible && !wasVisible) return

	nodes.value = visible
		? [...nodes.value, ...documents]
		: nodes.value.filter(({ type }) => type !== 'document')
	if (!visible) {
		await nextTick()
		if (!documentStates.value) void fitView()
	}
}, { immediate: true })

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

const documentEdges = [
	{ source: 'request', sourceHandle: 'document', target: 'in-review', targetHandle: 'left' },
	{ source: 'in-review', sourceHandle: 'right', target: 'manager', targetHandle: 'document-in' },
	{ source: 'manager', sourceHandle: 'document', target: 'in-revision', targetHandle: 'left' },
	{ source: 'in-revision', sourceHandle: 'bottom', target: 'revision', targetHandle: 'document-in' },
	{ source: 'approved', sourceHandle: 'document', target: 'is-approved', targetHandle: 'bottom' },
].map<Edge>((edge) => ({
	...edge,
	id: `${edge.source}-${edge.target}`,
	type: 'smoothstep',
	pathOptions: { offset: 8 },
	focusable: false,
	markerEnd: { type: MarkerType.Arrow, color: 'var(--dark2)' },
	style: {
		stroke: 'var(--dark2)',
		strokeWidth: 2,
		strokeDasharray: '1 5',
		strokeLinecap: 'round',
	},
}))
const visibleEdges = computed(() => documentStates.value ? [...edges, ...documentEdges] : edges)
</script>

<template lang="pug">
section(
	:class='{ "assistant-process_selectable": selectStages, "assistant-process_horizontal": horizontal }'
	:aria-labelledby='titleId'
)
	.row.items-center.justify-between.q-mb-sm
		h3.text-h6.q-my-none(:id='titleId')
			| {{ selectStages ? 'Схема процесса' : 'Согласование командировки' }}
		slot(name='heading-action')
	.assistant-process__canvas(
		ref='canvas'
		:class='{ "assistant-process__canvas_focused": focusedStage }'
	)
		VueFlow(
			:id='flowId'
			v-model:nodes='nodes'
			:edges='visibleEdges'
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
			@nodes-initialized='documentStates && fitView()'
			@node-click='inspect && $event.node.type !== "document" && emit("inspectNode", $event.node.id)'
		)
			template(v-slot:node-lane='{ data }')
				.assistant-process__lane
					.assistant-process__lane-title
						span {{ laneLabels?.[data.lane] ?? data.label }}
			template(v-if='inspect && horizontal' v-slot:node-input='{ data, sourcePosition }')
				div {{ data.label }}
				Handle(type='source' :position='sourcePosition ?? Position.Right')
				Handle.assistant-process__data-handle(id='document' type='source' :position='Position.Top')
			template(v-if='inspect && horizontal' v-slot:node-output='{ data, targetPosition }')
				Handle(type='target' :position='targetPosition ?? Position.Left')
				div {{ data.label }}
				Handle.assistant-process__data-handle(id='document' type='source' :position='Position.Top')
			template(v-slot:node-default='{ id, data, sourcePosition, targetPosition }')
				Handle(type='target' :position='targetPosition ?? Position.Top')
				Handle(
					v-if="id === 'manager'"
					id='resubmit' type='target'
					:position='horizontal ? Position.Top : Position.Left'
				)
				div {{ data.label }}
				Handle(type='source' :position='sourcePosition ?? Position.Bottom')
				template(v-if='inspect && horizontal && id === "manager"')
					Handle.assistant-process__data-handle(
						id='document-in' type='target' :position='Position.Top' style='left: 30%'
					)
					Handle.assistant-process__data-handle(
						id='document' type='source' :position='Position.Top' style='left: 82%'
					)
				Handle.assistant-process__data-handle(
					v-if='inspect && horizontal && id === "revision"'
					id='document-in' type='target' :position='Position.Top' style='left: 12%'
				)
			template(v-slot:node-document='{ id, data }')
				Handle.assistant-process__data-handle(id='left' type='target' :position='Position.Left')
				Handle.assistant-process__data-handle(id='bottom' type='target' :position='Position.Bottom')
				Handle.assistant-process__data-handle(id='right' type='source' :position='Position.Right')
				Handle.assistant-process__data-handle(id='bottom' type='source' :position='Position.Bottom')
				button.assistant-process__document.nodrag.nopan(
					type='button'
					aria-haspopup='dialog'
					:style='{ color: data.color }'
					@click.stop='emit("inspectDocument", id, data.name, data.state)'
				)
					q-icon(name='mdi-file-outline' size='26px' aria-hidden='true')
					span
						span.block {{ data.name }}
						strong [{{ data.state }}]
			template(v-if='inspect' #edge-smoothstep='edge')
				SmoothStepEdge(v-bind='edge')
				path.assistant-process__edge-pulse(
					v-if='animatedNode && (edge.source === animatedNode || edge.target === animatedNode)'
					:key='animatedNode'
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

.assistant-process_horizontal .assistant-process__lane-title {
	display: grid;
	grid-template-columns: minmax(0, 1fr);
	place-items: center;
	width: 28px;
	height: 100%;
	padding: 0;
	border-right: 1px solid var(--my-border-color);
	border-bottom: 0;

	span {
		transform: rotate(-90deg);
		white-space: nowrap;
	}
}

.assistant-process__document {
	display: flex;
	align-items: center;
	gap: 5px;
	width: 100%;
	height: 100%;
	padding: 6px 8px;
	border: 0;
	border-radius: 4px;
	background: white;
	box-shadow: 0 1px 5px rgb(0 0 0 / 12%);
	cursor: pointer;
	pointer-events: auto;
	font-size: 0.75rem;
	line-height: 1.15;
	text-align: left;
	white-space: nowrap;
}

.assistant-process__data-handle {
	opacity: 0;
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
