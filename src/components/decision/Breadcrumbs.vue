<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useBreadcrumbLabel } from '@/composable/useBreadcrumbLabel'
import { useProjectsStore } from '@/components/projects'

const route = useRoute()
const { resolveLabel } = useBreadcrumbLabel()
const projectsStore = useProjectsStore()

const breadcrumbs = computed(() => {
	const segments = route.path.split('/').filter(Boolean)
	const workflowLabels: Record<string, string> = {
		processHome: 'Процессы',
		processConstructor: 'Конструктор шаблонов',
		processMonitor: 'Мониторинг процессов',
		processMonitorSingle: 'Монитор экземпляра',
	}
	const workflowLabel = workflowLabels[String(route.name)]
	const projectId = String(route.params.projectId ?? '')
	const project = projectsStore.projects.find((item) => item.id === projectId)
	const projectLabel = route.name === 'projects' && projectId
		? projectsStore.drafts[projectId]?.name || project?.name || 'Проект не найден'
		: ''

	return segments
		.map((segment, index) => ({ segment, index, path: '/' + segments.slice(0, index + 1).join('/') }))
		.map(({ segment, index, path }) => ({
			label:
				projectLabel && index === segments.length - 1
					? projectLabel
					: workflowLabel && segment === 'process'
						? 'Процессы'
						: index === segments.length - 1 && workflowLabel
							? workflowLabel
							: resolveLabel(segment),
			path,
		}))
})
</script>

<template lang="pug">
.bread.row.items-center
	slot(name='leading')
		q-breadcrumbs.sdvig.col(separator-color='primary')
			q-breadcrumbs-el(
				v-for='(crumb, index) in breadcrumbs',
				:key='index',
				:label='crumb.label',
				:to='crumb.path'
			)
	slot(name='actions')
	q-btn.variant-link(v-if="route.name === 'decisions'" flat dense no-caps label='Вариант' to='/dvmain/variant')
</template>

<style scoped lang="scss">
.bread {
	position: relative;
	background: hsl(216 44% 83% / 1);
	margin-left: -4rem;
	font-size: 0.8rem;
	padding: 4px 15px;
}

.variant-link {
	position: absolute;
	left: 50%;
	transform: translateX(-50%);
}

.sdvig {
	margin-left: 3rem;
}
</style>
