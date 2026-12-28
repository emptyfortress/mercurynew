<script setup lang="ts">
import { computed, ref } from 'vue'

const value = defineModel<string>({ required: true })
const props = defineProps<{ options: string[]; placeholder: string }>()
const search = ref('')
const filtered = computed(() => {
	const query = search.value.toLowerCase()
	const options = props.options.filter((option) => option.toLowerCase().includes(query))
	if (search.value && !props.options.includes(search.value)) options.push(search.value)
	return options
})

function filter(input: string, update: (callback: () => void) => void) {
	update(() => { search.value = input.trim() })
}
</script>

<template lang="pug">
q-select(
	dense outlined clearable use-input options-dense,
	input-debounce="0",
	new-value-mode="add-unique",
	:placeholder="placeholder",
	:model-value="value || null",
	:options="filtered",
	@update:model-value="value = ($event ?? '').trim()",
	@filter="filter"
)
	template(#option="scope")
		q-item(v-bind="scope.itemProps")
			q-item-section
				q-item-label {{ scope.opt }}
				q-item-label(v-if="!options.includes(scope.opt)", caption) Ввести своё значение
</template>

<style scoped lang="scss">
.q-select {
	min-width: 9rem;
}
</style>
