<script setup lang="ts">
import { useId } from 'vue'
import RoleRulesOptions from './RoleRulesOptions.vue'

const titleId = useId()
const modelValue = defineModel<boolean>()
const role = defineModel<string>('role')
const pers = defineModel<string>('pers')
const emit = defineEmits(['set'])
const save = () => {
	emit('set', pers.value)
	modelValue.value = false
}
</script>

<template lang="pug">
q-dialog(
	v-model='modelValue'
	backdrop-filter='blur(4px) saturate(150%)'
	:aria-labelledby='titleId'
)
	q-card.role-rules-dialog
		q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
		q-card-section
			.text-h6(:id='titleId')
				|Правила выбора роли
				span.zg {{ role }}
		q-card-section
			RoleRulesOptions(v-model='pers')
		q-card-actions.q-mr-md.q-mb-md(align='right')
			q-btn(flat color="primary" label="Отмена" v-close-popup)
			q-btn(unelevated color="primary" label="Сохранить" @click="save")
</template>

<style scoped lang="scss">
.role-rules-dialog {
	width: 900px;
	max-width: 100%;
}

.zg {
	margin-left: 2rem;
	color: $primary;
	overflow-wrap: anywhere;
}
</style>
