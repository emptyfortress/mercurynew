<script setup lang="ts">
import { ref } from 'vue'
import GroupRoleOptions from './GroupRoleOptions.vue'
import PersonalRoleOptions from './PersonalRoleOptions.vue'

const rule = defineModel<string>()
const selectedType = ref('personal')
</script>

<template lang="pug">
.role-rules-options
	q-tabs(
		v-model='selectedType'
		dense active-color='primary' indicator-color='primary' align='left'
	)
		q-tab(name='personal' label='Персональные роли')
		q-tab(name='group' label='Групповые роли')
	q-separator
	q-tab-panels(v-model='selectedType')
		q-tab-panel(name='personal')
			PersonalRoleOptions(v-model='rule')
		q-tab-panel(name='group')
			GroupRoleOptions(v-model='rule')
</template>

<style scoped lang="scss">
.role-rules-options {
	container-type: inline-size;
}

@container (max-width: 520px) {
	.role-rules-options :deep(.grid) {
		grid-template-columns: minmax(0, 1fr);
		row-gap: 12px;
	}

	.role-rules-options :deep(.desc) {
		border-left: none;
		padding-left: 0;
	}
}
</style>
