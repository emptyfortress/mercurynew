<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import MajesticonsOpen from '@/components/icons/MajesticonsOpen.vue'
import ArtifactContent from './ArtifactContent.vue'
import type { Artifact, ArtifactId } from './Artifacts'

import type { ApplicationVersion } from './ApplicationVersions'

const router = useRouter()
const props = defineProps<{ expanded: boolean; tabs: Artifact[]; version: ApplicationVersion }>()
const activeTab = defineModel<ArtifactId>()
const emit = defineEmits<{
	close: []
	closeTab: [id: ArtifactId]
	toggleChat: []
	requestDebug: []
}>()
const tabIds = computed(() => props.tabs.map(({ id }) => id))
</script>

<template lang="pug">
aside.codex-artifacts.fit.column.no-wrap(
	aria-labelledby='codex-artifacts-title'
	:class='{ "codex-artifacts_expanded": expanded }'
)
	header.codex-artifacts__header.row.items-center.no-wrap.q-gutter-x-sm
		slot(name='navigation')
		h2.codex-artifacts__title.col#codex-artifacts-title Результаты · Версия {{ version.number }}
		slot(name='menu')
		q-btn(
			flat round dense color='primary'
			:icon='expanded ? "mdi-arrow-collapse-horizontal" : "mdi-arrow-expand-horizontal"'
			:title='expanded ? "Показать чат" : "Развернуть результаты на всю ширину"'
			@click='emit("toggleChat")'
		)
		q-btn(
			flat round dense color='primary'
			icon='mdi-close' title='Скрыть панель результатов'
			@click='emit("close")'
		)
	q-tabs.codex-artifacts__tabs.col-auto(
		v-model='activeTab'
		dense no-caps outside-arrows align='left'
		:breakpoint='0'
		indicator-color='primary'
	)
		template(v-for='tab in tabs' :key='tab.id')
			q-tab.codex-artifacts__tab-label(
				:name='tab.id'
				:title='tab.label'
				:class='{ "codex-artifacts__tab_active": tab.id === activeTab }'
				@keydown.delete.prevent.stop='emit("closeTab", tab.id)'
			)
				span.ellipsis {{ tab.label }}
			.codex-artifacts__tab-actions.row.items-center.no-wrap
				q-btn(
					flat round dense size='sm' color='primary'
					:href='router.resolve({ name: "codex.result", params: { title: tab.label } }).href'
					target='_blank' rel='noopener'
					:title='"Открыть «" + tab.label + "» в новой вкладке"'
				)
					q-icon
						MajesticonsOpen
				q-btn(
					flat round dense size='sm' color='primary'
					icon='mdi-close'
					:title='"Закрыть вкладку «" + tab.label + "»"'
					@click='emit("closeTab", tab.id)'
				)
	q-tab-panels.codex-artifacts__panels.col(
		:model-value='activeTab'
		keep-alive
		:keep-alive-include='tabIds'
	)
		q-tab-panel.q-pa-none(v-for='tab in tabs' :key='tab.id' :name='tab.id')
			slot(:name='tab.id')
				ArtifactContent(:version='version' :artifact-id='tab.id' @request-debug='emit("requestDebug")')
					template(v-slot:participants='')
						slot(name='participants' :artifact-id='tab.id')
</template>

<style scoped lang="scss">
.codex-artifacts {
	--trip-line: var(--my-border-color);
	--trip-tint: var(--bgLight);
	background: white;
	color: var(--dark2);
}

.codex-artifacts_expanded :deep(.codex-artifacts__diagram .assistant-process__canvas) {
	height: max(20rem, calc(var(--codex-height) - 11.5rem));
}

.codex-artifacts__header {
	min-height: 60px;
	padding: 8px 16px;
	border-bottom: 1px solid var(--my-border-color);
	background: var(--bgLight);
}

.codex-artifacts__title {
	margin: 0;
	font-size: 1rem;
	font-weight: 600;
	line-height: 1.5;
}

.codex-artifacts__tabs {
	border-bottom: 1px solid var(--my-border-color);
	background: var(--bgLight);
}

.codex-artifacts__tab_active {
	background: white;
}

.codex-artifacts__tab-label {
	min-height: 38px;
	max-width: 220px;
	padding: 0 56px 0 12px;
	border-right: 1px solid var(--my-border-color);
}

.codex-artifacts__tab-label :deep(.q-tab__content),
.codex-artifacts__tab-label .ellipsis {
	max-width: 100%;
}

.codex-artifacts__tab-actions {
	flex: 0 0 auto;
	z-index: 1;
	width: 48px;
	justify-content: space-around;
	margin: 0 4px 0 -52px;
}

.codex-artifacts__panels {
	min-height: 0;
}
</style>
