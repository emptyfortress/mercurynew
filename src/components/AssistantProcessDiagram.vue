<script setup lang="ts">
import { ref, watch } from 'vue'
import { MarkerType, Position, useVueFlow, VueFlow } from '@vue-flow/core'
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

const nodes = ref<Node[]>([
	{
		id: 'request',
		type: 'input',
		position: { x: 0, y: 0 },
		data: { label: 'Подать заявку' },
	},
	{
		id: 'manager',
		position: { x: 230, y: 0 },
		data: { label: 'Согласование руководителем' },
	},
	{
		id: 'accounting',
		position: { x: 500, y: 0 },
		data: { label: 'Проверка бухгалтером' },
	},
	{
		id: 'approved',
		type: 'output',
		position: { x: 730, y: 0 },
		data: { label: 'Заявка согласована' },
	},
	{
		id: 'revision',
		type: 'output',
		position: { x: 500, y: 142 },
		data: { label: 'Вернуть сотруднику на доработку' },
	},
].map((node) => ({ ...node, sourcePosition: Position.Right, targetPosition: Position.Left })))

const edges: Edge[] = [
	{ id: 'request-manager', source: 'request', target: 'manager' },
	{ id: 'manager-accounting', source: 'manager', target: 'accounting', label: 'Согласовано' },
	{ id: 'manager-revision', source: 'manager', target: 'revision', label: 'Нужны правки' },
	{ id: 'accounting-approved', source: 'accounting', target: 'approved' },
]

const defaultEdgeOptions = {
	type: 'smoothstep',
	markerEnd: MarkerType.ArrowClosed,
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

.assistant-process__canvas :deep(.vue-flow__node) {
	width: 176px;
	border-color: var(--my-border-color);
	color: var(--dark2);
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
