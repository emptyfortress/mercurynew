<script setup lang="ts">
import type { ApplicationVersion } from './ApplicationVersions'

defineProps<{
	version: Pick<ApplicationVersion, 'number' | 'status'>
	canDelete: boolean
}>()

const emit = defineEmits<{
	createVersion: [number: number]
	deleteVersion: [number: number]
	publishVersion: [number: number]
	viewVersion: [number: number]
}>()
</script>

<template lang="pug">
.application-version-actions.column
	template(v-if='version.status === 0')
		q-btn(
			outline color='primary' size='sm' label='Удалить версию'
			:disable='!canDelete' @click='emit("deleteVersion", version.number)'
		)
		q-btn(
			outline color='primary' size='sm' label='Опубликовать'
			@click='emit("publishVersion", version.number)'
		)
	q-btn(
		v-else outline color='primary' size='sm' label='Просмотреть'
		@click='emit("viewVersion", version.number)'
	)
	q-btn(
		outline color='primary' size='sm' label='Создать версию'
		@click='emit("createVersion", version.number)'
	)
</template>

<style scoped lang="scss">
.application-version-actions {
	gap: 4px;
}
</style>
