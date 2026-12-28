<script setup lang="ts">
import { computed, ref } from 'vue'
import type { YuzdoDirectoryOption } from '@/stores/yuzdoOrganizations'
import YuzdoCellValue from './YuzdoCellValue.vue'

const props = defineProps<{
	modelValue: string | null
	options: YuzdoDirectoryOption[]
	prompt: string
	readOnly: boolean
}>()
const emit = defineEmits<{ 'update:modelValue': [id: string | null] }>()
const query = ref('')
const label = computed(() => props.options.find(({ id }) => id === props.modelValue)?.label)
const filtered = computed(() => {
	const search = query.value.trim().toLocaleLowerCase('ru')
	return props.options.filter(({ label, details }) =>
		`${label} ${details ?? ''}`.toLocaleLowerCase('ru').includes(search)
	)
})
</script>

<template lang="pug">
YuzdoCellValue(:value="label")
	template(#default v-if="!readOnly")
		button.yuzdo-directory-trigger(type="button", :title="label || prompt")
			| {{ label || prompt }}
			q-menu(anchor="bottom start", self="top start", @before-show="query = ''")
				.yuzdo-directory-menu
					q-input.q-ma-sm(
						v-model="query", dense outlined autofocus,
						placeholder="Поиск по справочнику"
					)
						template(#prepend)
							q-icon(name="mdi-magnify")
					q-list.yuzdo-directory-options(dense)
						q-item(
							v-if="modelValue",
							clickable,
							@click="emit('update:modelValue', null)",
							v-close-popup
						)
							q-item-section Очистить выбор
						q-item(
							v-for="option in filtered",
							:key="option.id",
							clickable,
							:active="option.id === modelValue",
							@click="emit('update:modelValue', option.id)",
							v-close-popup
						)
							q-item-section
								q-item-label {{ option.label }}
								q-item-label(v-if="option.details", caption) {{ option.details }}
						div.text-grey-7.q-pa-sm(v-if="!filtered.length") Ничего не найдено
</template>

<style scoped lang="scss">
.yuzdo-directory-trigger {
	display: block;
	max-width: 100%;
	padding: 0;
	border: 0;
	background: none;
	color: var(--q-primary);
	font: inherit;
	text-align: left;
	text-decoration: underline dotted;
	text-underline-offset: 0.18em;
	cursor: pointer;
}

.yuzdo-directory-menu {
	min-width: min(18rem, 85vw);
}

.yuzdo-directory-options {
	max-height: 16rem;
	overflow-y: auto;
}
</style>
