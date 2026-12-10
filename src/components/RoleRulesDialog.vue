<script setup lang="ts">
import RoleRulesOptions from './RoleRulesOptions.vue'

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
q-dialog(v-model="modelValue")
	q-card(style="min-width: 900px;")
		q-btn.close(round color="negative" icon="mdi-close" v-close-popup)
		q-card-section
			.text-h6
				|Правила выбора роли
				span.zg {{ role }}
		q-card-section
			RoleRulesOptions(v-model='pers')
		q-card-actions.q-mr-md.q-mb-md(align='right')
			q-btn(flat color="primary" label="Отмена" v-close-popup)
			q-btn(unelevated color="primary" label="Сохранить" @click="save")
</template>

<style scoped lang="scss">
.zg {
	margin-left: 2rem;
	color: $primary;
}
</style>
