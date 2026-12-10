<script setup lang="ts">
import { artifactGroups, createArtifactTab, type Artifact } from './Artifacts'

defineProps<{ iconOnly?: boolean; insidePanel?: boolean }>()
const emit = defineEmits<{ open: [artifact: Artifact] }>()
</script>

<template lang="pug">
q-btn(
	flat no-caps color='primary'
	:icon='insidePanel ? "mdi-plus" : "mdi-file-document-multiple-outline"'
	:label='iconOnly ? undefined : "Артефакты"'
	:title='insidePanel ? "Открыть артефакт" : "Артефакты"'
	:dense='insidePanel'
	:round='insidePanel'
	aria-haspopup='menu'
)
	q-menu(auto-close)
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
