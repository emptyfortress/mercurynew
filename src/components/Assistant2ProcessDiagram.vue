<script setup lang="ts">
import { computed } from 'vue'
import { MarkerType, Position, VueFlow } from '@vue-flow/core'
import type { Edge, Node } from '@vue-flow/core'
import { Background, Controls, PanelPosition } from '@vue-flow/additional-components'

const props = defineProps<{
	withExpenses: boolean
	highlightChanges: boolean
}>()

const nodes = computed<Node[]>(() => {
	const steps: Node[] = [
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
	]
	if (props.withExpenses) {
		steps.push({
			id: 'accounting',
			position: { x: 500, y: 0 },
			data: { label: 'Проверка бухгалтером' },
			class: props.highlightChanges ? 'assistant2-node-new' : undefined,
		})
	}
	const approvedX = props.withExpenses ? 730 : 500
	steps.push(
		{
			id: 'approved',
			type: 'output',
			position: { x: approvedX, y: 0 },
			data: { label: 'Заявка согласована' },
		},
		{
			id: 'revision',
			type: 'output',
			position: { x: 500, y: 142 },
			data: { label: 'Вернуть сотруднику на доработку' },
		},
	)
	return steps.map((node) => ({
		...node,
		sourcePosition: Position.Right,
		targetPosition: Position.Left,
	}))
})

const edges = computed<Edge[]>(() => {
	const links: Edge[] = [
		{ id: 'request-manager', source: 'request', target: 'manager' },
		{ id: 'manager-revision', source: 'manager', target: 'revision', label: 'Нужны правки' },
	]
	if (props.withExpenses) {
		links.push(
			{ id: 'manager-accounting', source: 'manager', target: 'accounting', label: 'Согласовано' },
			{ id: 'accounting-approved', source: 'accounting', target: 'approved' },
		)
	} else {
		links.push({
			id: 'manager-approved',
			source: 'manager',
			target: 'approved',
			label: 'Согласовано',
		})
	}
	return links
})

const defaultEdgeOptions = {
	type: 'smoothstep',
	markerEnd: MarkerType.ArrowClosed,
}
</script>

<template lang="pug">
section
	h3.assistant2-process__title.text-h6.q-mt-none.q-mb-sm Согласование командировки
	.assistant2-process__canvas
		VueFlow(
			:key="withExpenses ? 'with-expenses' : 'approval-only'"
			:nodes='nodes'
			:edges='edges'
			:default-edge-options='defaultEdgeOptions'
			fit-view-on-init
			:min-zoom='0.2'
			:max-zoom='1.5'
			:nodes-draggable='false'
			:nodes-connectable='false'
			:edges-updatable='false'
			:elements-selectable='false'
			:delete-key-code='null'
			:zoom-on-scroll='false'
			:prevent-scrolling='false'
		)
			Background(:gap='20' :size='1' pattern-color='var(--my-border-color)')
			Controls(:position='PanelPosition.BottomRight' :show-interactive='false')
</template>

<style scoped lang="scss">
.assistant2-process__title {
	margin-top: 0;
}

.assistant2-process__canvas {
	height: clamp(16rem, 36vh, 24rem);
	border: 1px solid var(--my-border-color);
	border-radius: var(--rad);
	background: var(--bgLight);
	overflow: hidden;
}

.assistant2-process__canvas :deep(.vue-flow__node) {
	width: 176px;
	border-color: var(--my-border-color);
	color: var(--dark2);
}

.assistant2-process__canvas :deep(.vue-flow__node.assistant2-node-new) {
	border-color: var(--green);
	box-shadow: 0 0 0 2px var(--green);
}
</style>
