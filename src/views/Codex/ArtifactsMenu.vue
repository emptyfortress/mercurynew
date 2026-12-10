<script setup lang="ts">
import { computed } from 'vue'
import IconautScanText from '@/components/icons/IconautScanText.vue'
import { artifactGroups, createArtifactTab, type Artifact } from './Artifacts'

const props = defineProps<{
	iconOnly?: boolean
	insidePanel?: boolean
	contextPicker?: boolean
	context?: Artifact | null
}>()
const emit = defineEmits<{ open: [artifact: Artifact]; clear: [] }>()
const buttonLabel = computed(() => props.contextPicker ? 'Задать контекст' : 'Артефакты')
const buttonIcon = computed(() => {
	if (props.contextPicker) return
	return props.insidePanel ? 'mdi-plus' : 'mdi-file-document-multiple-outline'
})
</script>

<template lang="pug">
q-chip.q-ma-none(
	v-if='contextPicker && context'
	dense color='blue-1' text-color='primary' removable
	:icon='context.icon'
	:label='context.label'
	:title='context.label'
	remove-aria-label='Очистить контекст'
	@remove='emit("clear")'
)
q-btn(
	v-else=''
	flat no-caps color='primary'
	:icon='buttonIcon'
	:label='contextPicker || iconOnly ? undefined : buttonLabel'
	:title='insidePanel ? "Открыть артефакт" : buttonLabel'
	:dense='insidePanel || contextPicker'
	:size='contextPicker ? "sm" : undefined'
	:round='insidePanel'
	aria-haspopup='menu'
)
	template(v-if='contextPicker')
		q-icon(:left='!iconOnly' aria-hidden='true')
			IconautScanText
		span.block(v-if='!iconOnly') {{ buttonLabel }}
	q-menu(
		auto-close
		:anchor='contextPicker ? "top left" : undefined'
		:self='contextPicker ? "bottom left" : undefined'
	)
		q-list.codex-artifacts-menu(dense padding role='menu')
			template(v-for='group in artifactGroups' :key='group.title')
				template(v-if='group.title')
					q-separator.q-my-xs
					q-item-label.text-weight-bold(header) {{ group.title }}
				q-item(
					v-for='artifact in group.items'
					:key='artifact.id'
					clickable
					role='menuitem'
					@click='emit("open", artifact)'
				)
					q-item-section(avatar)
						q-icon(:name='artifact.icon' color='primary' size='20px')
					q-item-section {{ artifact.label }}
			template(v-if='!contextPicker')
				q-separator.q-my-xs
				q-item(clickable role='menuitem' @click='emit("open", createArtifactTab)')
					q-item-section(avatar)
						q-icon(:name='createArtifactTab.icon' color='primary' size='20px')
					q-item-section Создать артефакт
</template>

<style scoped lang="scss">
.codex-artifacts-menu {
	min-width: 16rem;
}

.codex-artifacts-menu :deep(.q-item__section--avatar) {
	min-width: 36px;
}
</style>
