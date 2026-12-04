<script setup lang="ts">
import { ref } from 'vue'
import Breadcrumbs from '@/components/decision/Breadcrumbs.vue'
import prompt from '../../.archify/workflow-contract-approval-20261204-100104/prompt.txt?raw'
import model from '../../.archify/workflow-contract-approval-20261204-100104/candidate.json?raw'
import story from '../../.archify/workflow-contract-approval-20261204-100104/story.json?raw'

const diagramUrl = `${import.meta.env.BASE_URL}diagrams/contract-approval.html`

const sources = [
	{ title: 'Исходный промт', content: prompt },
	{ title: 'JSON-модель', content: model },
	{ title: 'Сценарий Story', content: story },
]
const currentSource = ref(sources[0])
const sourceDialogOpen = ref(false)

function showSource(source: (typeof sources)[number]) {
	currentSource.value = source
	sourceDialogOpen.value = true
}

function getPageStyle(offset: number) {
	return { height: `calc(100dvh - ${offset}px)` }
}
</script>

<template lang="pug">
q-page.column.no-wrap(:style-fn='getPageStyle')
	Breadcrumbs.col-auto
		template(#leading)
			.row.items-center.q-ml-xl
				q-btn.q-mr-xs(
					v-for='source in sources',
					:key='source.title',
					:label='source.title',
					flat,
					dense,
					no-caps,
					color='primary',
					size='0.75rem',
					aria-haspopup='dialog',
					@click='showSource(source)'
				)
	iframe.contract-approval-workflow(:src='diagramUrl' title='Согласование договора')
	q-dialog(
		v-model='sourceDialogOpen',
		backdrop-filter='blur(4px) saturate(150%)',
		aria-labelledby='workflow-source-title'
	)
		q-card.workflow-source.column.no-wrap
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-card-section
				h2#workflow-source-title.text-h6.q-my-none {{ currentSource.title }}
			q-separator
			q-card-section.scroll(tabindex='0')
				pre.workflow-source__content(:key='currentSource.title') {{ currentSource.content }}
</template>

<style lang="scss" scoped>
.contract-approval-workflow {
	display: block;
	flex: 1;
	width: 100%;
	min-height: 0;
	border: 0;
}

.workflow-source {
	width: 880px;
	max-width: calc(100vw - 48px);
	max-height: min(78dvh, 760px);
}

.workflow-source__content {
	margin: 0;
	font-size: 0.875rem;
	line-height: 1.55;
	overflow-wrap: anywhere;
	white-space: pre-wrap;
}
</style>
