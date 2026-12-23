<script setup lang="ts">
import { computed } from 'vue'
import IconautScanText from '@/components/icons/IconautScanText.vue'
import IconParkOutlinePlay from '@/components/icons/IconParkOutlinePlay.vue'
import {
	artifactGroups,
	contextArtifactGroups,
	createArtifactTab,
	type Artifact,
	type ChatContext,
} from './Artifacts'

const props = defineProps<{
	iconOnly?: boolean
	insidePanel?: boolean
	contextPicker?: boolean
	allowContextChange?: boolean
	contexts?: readonly ChatContext[]
}>()
const emit = defineEmits<{ open: [artifact: Artifact]; clear: [id: string] }>()
const menuGroups = computed(() => props.contextPicker ? contextArtifactGroups : artifactGroups)
const buttonLabel = computed(() => props.contextPicker ? 'Задать контекст' : 'Результаты')
const buttonIcon = computed(() => {
	if (props.contextPicker) return
	return props.insidePanel ? 'mdi-plus' : 'mdi-file-document-multiple-outline'
})
</script>

<template lang="pug">
.codex-artifacts-contexts(v-if='contextPicker && contexts?.length')
	q-chip.codex-artifacts-context-chip.q-ma-none(
		v-for='context in contexts'
		:key='context.id'
		dense color='blue-1' text-color='primary' removable
		:icon='context.icon'
		:label='context.label'
		:title='context.label'
		:remove-aria-label='"Убрать контекст «" + context.label + "»"'
		@remove='emit("clear", context.id)'
	)
q-btn(
	v-if='!contextPicker || !contexts?.length || allowContextChange'
	flat no-caps color='primary'
	:icon='buttonIcon'
	:label='contextPicker || iconOnly ? undefined : buttonLabel'
	:title='insidePanel ? "Открыть результат" : buttonLabel'
	:dense='insidePanel || contextPicker'
	:size='contextPicker ? "sm" : undefined'
	:round='insidePanel || (contextPicker && iconOnly)'
	aria-haspopup='menu'
)
	template(v-if='contextPicker')
		q-icon(:left='!iconOnly' aria-hidden='true')
			IconautScanText
		span.block(v-if='!iconOnly') {{ buttonLabel }}
	q-menu(
		auto-close separate-close-popup
		:anchor='contextPicker ? "top left" : undefined'
		:self='contextPicker ? "bottom left" : undefined'
	)
		q-list.codex-artifacts-menu(dense padding role='menu')
			slot(name='menu-items')
				template(v-for='(group, index) in menuGroups' :key='group.items[0].id')
					q-separator.q-my-xs(v-if='index > 0')
					q-item-label.q-pb-xs.text-caption.text-weight-light.text-uppercase(
						v-if='group.title'
						header
					)
						| {{ group.title }}
					q-item(
						v-for='artifact in group.items'
						:key='artifact.id'
						clickable
						role='menuitem'
						@click='emit("open", artifact)'
					)
						q-item-section(avatar)
							q-icon(v-if='!contextPicker && artifact.id === "debug"' color='primary' size='20px')
								IconParkOutlinePlay
							q-icon(v-else :name='artifact.icon' color='primary' size='20px')
						q-item-section {{ artifact.label }}
			template(v-if='!contextPicker')
				q-separator.q-my-xs
				q-item(clickable role='menuitem' @click='emit("open", createArtifactTab)')
					q-item-section(avatar)
						q-icon(:name='createArtifactTab.icon' color='primary' size='20px')
					q-item-section {{ createArtifactTab.label }}
</template>

<style scoped lang="scss">
.codex-artifacts-contexts {
	display: flex;
	flex-wrap: wrap;
	gap: 4px;
	min-width: 0;
}

.codex-artifacts-context-chip {
	min-width: 0;
}

.codex-artifacts-menu {
	min-width: 16rem;
}

.codex-artifacts-menu :deep(.q-item__section--avatar) {
	min-width: 36px;
}
</style>
