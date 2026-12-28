<script setup lang="ts">
import { computed, ref } from 'vue'
import type { YuzdoDirectoryOption } from '@/stores/yuzdoOrganizations'
import YuzdoCellValue from './YuzdoCellValue.vue'

const props = withDefaults(defineProps<{
	modelValue: string | null
	options: YuzdoDirectoryOption[]
	prompt: string
	readOnly: boolean
	clearable?: boolean
	searchPlaceholder?: string
}>(), {
	clearable: true,
	searchPlaceholder: 'Поиск по справочнику',
})
const emit = defineEmits<{ 'update:modelValue': [id: string | null] }>()
const query = ref('')
const selected = computed(() => props.options.find(({ id }) => id === props.modelValue))
const label = computed(() => selected.value?.label)
const fullLabel = computed(() => selected.value?.menuLabel ?? label.value)
const filtered = computed(() => {
	const search = query.value.trim().toLocaleLowerCase('ru')
	return props.options.filter(({ label, menuLabel, details }) =>
		[label, menuLabel, details].filter(Boolean).join(' ').toLocaleLowerCase('ru').includes(search)
	)
})
</script>

<template lang="pug">
YuzdoCellValue(:value="fullLabel")
	template(#default)
		button.yuzdo-directory-trigger(v-if="!readOnly", type="button", :title="fullLabel || prompt")
			| {{ label || prompt }}
			q-menu(anchor="bottom start", self="top start", @before-show="query = ''")
				.yuzdo-directory-menu
					q-input.q-ma-sm(
						v-model="query", dense outlined autofocus,
						:placeholder="searchPlaceholder"
					)
						template(#prepend)
							q-icon(name="mdi-magnify")
					q-list.yuzdo-directory-options(dense)
						q-item(
							v-if="clearable && modelValue",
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
								q-item-label {{ option.menuLabel || option.label }}
								q-item-label(v-if="option.details", caption) {{ option.details }}
						div.text-grey-7.q-pa-sm(v-if="!filtered.length") Ничего не найдено
		span(v-else, :title="fullLabel") {{ label || '—' }}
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
	max-width: min(25rem, 85vw);
	overflow-y: auto;
	overflow-wrap: anywhere;
}
</style>
