<script setup lang="ts">
import { mdiPencilOutline } from '@quasar/extras/mdi-v7'

defineOptions({ name: 'MdiPencilOutline' })
</script>

<template>
	<svg
		class="mdi-pencil-outline-icon"
		xmlns="http://www.w3.org/2000/svg"
		width="1em"
		height="1em"
		viewBox="0 0 24 24"
	>
		<!-- Material Design Icons by Pictogrammers. Apache-2.0: https://pictogrammers.com/docs/general/license/ -->
		<path fill="currentColor" :d="mdiPencilOutline" />
	</svg>
</template>

<style scoped lang="scss">
.mdi-pencil-outline-icon {
	flex-shrink: 0;
}
</style>
