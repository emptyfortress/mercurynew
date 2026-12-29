<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute, useRouter } from 'vue-router'
import { useQuasar, type QForm } from 'quasar'
import YuzdoOrganizations from '@/components/yuzdo/YuzdoOrganizations.vue'
import YuzdoPartners from '@/components/yuzdo/YuzdoPartners.vue'
import YuzdoRules from '@/components/yuzdo/YuzdoRules.vue'
import YuzdoServices from '@/components/yuzdo/YuzdoServices.vue'
import { emptyDiadocSettings, useYuzdoConnections } from '@/stores/yuzdoConnections'

const tabs = [
	{ name: 'parameters', label: 'Параметры' },
	{ name: 'organizations', label: 'Организации и ящики' },
	{ name: 'partners', label: 'Контрагенты' },
	{ name: 'rules', label: 'Правила обработки' },
	{ name: 'services', label: 'Сервисы' },
] as const
type Tab = (typeof tabs)[number]['name']

const $q = useQuasar()
const route = useRoute()
const router = useRouter()
const store = useYuzdoConnections()
const creating = ref(false)
const readOnly = ref(false)
const listWidth = ref(270)
const listCollapsed = ref(false)
const pageStyle = () => ({ minHeight: '0' })
const deleteDialog = ref(false)
const pendingDelete = ref<{ id: string; name: string }>()
const discardDialog = ref(false)
const discardConfirmed = ref(false)
const proxyOpen = ref(false)
const form = ref<QForm>()
const formSaveError = ref('')
const deleteSaveError = ref('')
const tabEditor = ref<{ dirty: boolean; discardChanges: () => void }>()
let resolveDiscard: ((confirmed: boolean) => void) | undefined

const selected = computed(() =>
	store.connections.find(({ id }) => id === route.query.connection) ?? store.connections.at(0)
)
const selectedId = computed(() => selected.value?.id)
const activeTab = computed<Tab>(() => {
	const connection = route.query.connection
	if (!selected.value || (connection !== undefined && connection !== selectedId.value)) {
		return 'parameters'
	}
	return tabs.find(({ name }) => name === route.query.tab)?.name ?? 'parameters'
})
const savedSettings = computed(() => {
	return creating.value ? emptyDiadocSettings : selected.value?.settings ?? emptyDiadocSettings
})
const draft = ref({ ...savedSettings.value })
const dirty = computed(() => JSON.stringify(draft.value) !== JSON.stringify(savedSettings.value))
const listToggleLabel = computed(() => listCollapsed.value ? 'Показать список' : 'Скрыть список')
const nameRules = [
	(value: string) => value.trim().length > 0 || 'Введите имя подключения',
	(value: string) => !connectionNameTaken(value) || 'Подключение с таким именем уже существует',
]
const required = (value: string) => value.trim().length > 0 || 'Заполните поле'

function connectionNameTaken(value: string) {
	const name = value.trim().toLocaleLowerCase('ru')
	return store.connections.some(({ id, settings }) =>
		(creating.value || id !== selectedId.value) &&
		settings.name.toLocaleLowerCase('ru') === name
	)
}

function fillDemoSettings() {
	if (!creating.value || readOnly.value) return

	let number = 1
	while (connectionNameTaken(`Диадок · Демо ${number}`)) number++

	draft.value = {
		...emptyDiadocSettings,
		name: `Диадок · Демо ${number}`,
		apiKey: `demo-api-key-${number}`,
		apiUrl: 'https://diadoc.example.invalid',
		login: `demo-${number}@example.invalid`,
		password: `demo-password-${number}`,
	}
	proxyOpen.value = false
	formSaveError.value = ''
	form.value?.resetValidation()
}

function resetForm() {
	draft.value = { ...savedSettings.value }
	formSaveError.value = ''
	proxyOpen.value = Boolean(
		draft.value.proxyAddress || draft.value.proxyLogin || draft.value.proxyPassword
	)
	form.value?.resetValidation()
}

resetForm()

function replaceContext(connection: string | undefined, tab: Tab) {
	return router.replace({
		query: { ...route.query, connection, tab: connection ? tab : undefined },
		hash: route.hash,
	})
}

watch(
	[() => route.query.connection, () => route.query.tab, selectedId],
	([connection, tab], [previousConnection, previousTab]) => {
		if (connection !== previousConnection || tab !== previousTab) creating.value = false
		if (!creating.value) resetForm()
	}
)

watch(
	() => store.connections.map(({ id }) => id),
	(ids, previousIds) => {
		const connection = route.query.connection
		if (creating.value || typeof connection !== 'string' || ids.includes(connection)) return

		const previousIndex = previousIds.indexOf(connection)
		if (previousIndex < 0) return

		resetForm()
		void replaceContext(ids[previousIndex] ?? ids.at(-1), 'parameters')
	}
)

function confirmDiscard() {
	if (resolveDiscard) return false
	if (!dirty.value && !tabEditor.value?.dirty) return true

	discardConfirmed.value = false
	discardDialog.value = true
	return new Promise<boolean>((resolve) => {
		resolveDiscard = resolve
	})
}

function finishDiscard() {
	const resolve = resolveDiscard
	resolveDiscard = undefined
	if (discardConfirmed.value) tabEditor.value?.discardChanges()
	resolve?.(discardConfirmed.value)
}

onBeforeRouteLeave(confirmDiscard)
onBeforeRouteUpdate((to, from) => {
	const sameContext = to.query.connection === from.query.connection && to.query.tab === from.query.tab
	return sameContext || confirmDiscard()
})

async function openCreate() {
	if (readOnly.value || creating.value || !(await confirmDiscard())) return
	creating.value = true
	resetForm()
}

async function selectConnection(id: string) {
	if ((!creating.value && selectedId.value === id) || !(await confirmDiscard())) return
	creating.value = false
	if ($q.screen.lt.sm) listCollapsed.value = true
	resetForm()
	await replaceContext(id, 'parameters')
}

async function selectTab(tab: Tab) {
	if (activeTab.value === tab || !(await confirmDiscard())) return
	resetForm()
	await replaceContext(selectedId.value, tab)
}

async function setReadOnly(value: boolean) {
	if (value && !(await confirmDiscard())) return
	readOnly.value = value
	if (value) {
		cancelForm()
		tabEditor.value?.discardChanges()
	}
}

function cancelForm() {
	creating.value = false
	resetForm()
}

function requestDelete(id: string, name: string) {
	if (readOnly.value) return

	pendingDelete.value = { id, name }
	deleteSaveError.value = ''
	deleteDialog.value = true
}

function deleteConnection() {
	const target = pendingDelete.value
	if (readOnly.value || !target || !store.connections.some(({ id }) => id === target.id)) return

	const wasSelected = target.id === selectedId.value
	if (!store.remove(target.id)) {
		deleteSaveError.value = store.saveError
		return
	}
	if (wasSelected) tabEditor.value?.discardChanges()
	deleteDialog.value = false
	$q.notify({ message: 'Подключение удалено', icon: 'mdi-check' })
}

async function saveConnection() {
	if (readOnly.value || (!creating.value && (!selected.value || !dirty.value))) return

	const settings = { ...draft.value, name: draft.value.name.trim() }
	if (creating.value) {
		const id = store.add(settings)
		if (!id) {
			formSaveError.value = store.saveError
			return
		}
		creating.value = false
		resetForm()
		await replaceContext(id, 'organizations')
		$q.notify({ message: 'Подключение создано', icon: 'mdi-check' })
		return
	}
	if (!selected.value || !store.update(selected.value.id, settings)) {
		formSaveError.value = store.saveError
		return
	}
	$q.notify({ message: 'Параметры сохранены', icon: 'mdi-check' })
	resetForm()
}
</script>

<template lang="pug">
q-page.yuzdo-operators.q-pa-lg(:style-fn="pageStyle")
	q-splitter.yuzdo-workspace(
		:model-value="listCollapsed ? 0 : listWidth",
		unit="px",
		:limits="listCollapsed ? [0, 0] : [220, 380]",
		:disable="listCollapsed",
		:class="{ 'yuzdo-workspace--collapsed': listCollapsed }",
		@update:model-value="listWidth = listCollapsed ? listWidth : $event"
	)
		template(#before)
			aside.yuzdo-sidebar(v-show="!listCollapsed")
				q-toggle.q-mb-sm(
					dense,
					label="Режим чтения (демо)",
					:model-value="readOnly",
					@update:model-value="setReadOnly"
				)
				q-separator.q-mb-sm
				h2.text-subtitle1.text-weight-medium.q-ma-none.q-px-sm.q-pb-sm
					| Подключения к оператору
				q-list.yuzdo-connections(v-if="store.connections.length", padding)
					q-item.yuzdo-connection(
						v-for="connection in store.connections",
						:key="connection.id",
						clickable,
						:active="!creating && connection.id === selectedId",
						active-class="yuzdo-connection--selected",
						@click="selectConnection(connection.id)"
					)
						q-item-section(avatar)
							q-icon(name="mdi-connection", color="primary")
						q-item-section
							q-item-label.ellipsis(:title="connection.settings.name")
								| {{ connection.settings.name }}
							q-item-label(caption) Диадок
						q-item-section(side)
							q-btn(
								flat round dense size="sm" color="negative" icon="mdi-delete-outline",
								:title="`Удалить подключение «${connection.settings.name}»`",
								:disable="readOnly",
								@click.stop="requestDelete(connection.id, connection.settings.name)",
								@keyup.stop
							)
				div.text-grey-7.q-pa-sm(v-else) Список пуст
				q-space
				.yuzdo-sidebar-actions
					q-btn.yuzdo-sidebar-add(
						fab-mini round color="primary" icon="mdi-plus",
						title="Добавить подключение",
						:disable="readOnly || creating",
						@click="openCreate"
					)

		template(#after)
			section.yuzdo-editor
				header.yuzdo-editor-header.row.items-center.no-wrap.q-gutter-x-sm
					q-btn(
						flat round dense color="primary",
						:icon="listCollapsed ? 'mdi-forwardburger' : 'mdi-backburger'",
						:title="listToggleLabel",
						@click="listCollapsed = !listCollapsed"
					)
					h2.text-h6.ellipsis.q-my-none(
						v-if="creating || selected",
						:title="creating ? 'Подключение к оператору' : selected?.settings.name"
					)
						| {{ creating ? 'Подключение к оператору' : selected?.settings.name }}

				q-banner.bg-amber-1.rounded-borders.q-mb-md(v-if="readOnly", dense)
					template(#avatar)
						q-icon(name="mdi-lock-outline", color="primary")
					| Только чтение. Анна Петрова редактирует настройки.

				template(v-if="selected && !creating")
					q-tabs(
						:model-value="activeTab",
						align="left",
						dense,
						no-caps,
						active-color="primary",
						indicator-color="primary",
						@update:model-value="selectTab"
					)
						q-tab(v-for="tab in tabs", :key="tab.name", :name="tab.name", :label="tab.label")
					q-separator

				q-form.yuzdo-form(
					v-if="creating || (selected && activeTab === 'parameters')",
					@submit="saveConnection"
				)
					.row.items-center.justify-between.q-gutter-sm.q-mb-md(v-if="creating")
						div.text-body2.text-grey-8 Введите реквизиты, полученные у оператора.
						q-btn(
							flat dense no-caps color="primary",
							type="button",
							label="Заполнить демоданными",
							@click="fillDemoSettings"
						)
					.yuzdo-fields
						.yuzdo-field(v-if="creating")
							label.text-body2(for="yuzdo-connector") Коннектор
							q-select(
								for="yuzdo-connector",
								model-value="Диадок",
								:options="['Диадок']",
								outlined dense hide-bottom-space
							)
						.yuzdo-field
							label.text-body2(for="yuzdo-name") Имя подключения
							q-input(
								for="yuzdo-name",
								v-model="draft.name",
								outlined dense hide-bottom-space lazy-rules,
								:rules="nameRules",
								:readonly="readOnly"
							)
					h3.text-subtitle2.q-mt-lg.q-mb-sm Доступ к Диадоку
					.yuzdo-fields
						.yuzdo-field
							label.text-body2(for="yuzdo-api-key") Ключ API
							q-input(
								for="yuzdo-api-key",
								v-model="draft.apiKey",
								type="password",
								autocomplete="off",
								outlined dense hide-bottom-space lazy-rules,
								:rules="[required]",
								:readonly="readOnly"
							)
						.yuzdo-field
							label.text-body2(for="yuzdo-api-url") Адрес API (необязательно)
							q-input(
								for="yuzdo-api-url",
								v-model="draft.apiUrl",
								outlined dense,
								:readonly="readOnly"
							)
						.yuzdo-field
							label.text-body2(for="yuzdo-login") Логин
							q-input(
								for="yuzdo-login",
								v-model="draft.login",
								autocomplete="off",
								outlined dense hide-bottom-space lazy-rules,
								:rules="[required]",
								:readonly="readOnly"
							)
						.yuzdo-field
							label.text-body2(for="yuzdo-password") Пароль
							q-input(
								for="yuzdo-password",
								v-model="draft.password",
								type="password",
								autocomplete="new-password",
								outlined dense hide-bottom-space lazy-rules,
								:rules="[required]",
								:readonly="readOnly"
							)
						.yuzdo-field
							label.text-body2(for="yuzdo-certificate") Отпечаток сертификата (необязательно)
							q-input(
								for="yuzdo-certificate",
								v-model="draft.certificateThumbprint",
								outlined dense,
								:readonly="readOnly"
							)
					q-expansion-item.yuzdo-proxy.q-mt-md(
						v-model="proxyOpen",
						dense,
						icon="mdi-server-network",
						label="Параметры прокси"
					)
						.yuzdo-fields.q-pa-md
							.yuzdo-field.yuzdo-proxy-address
								label.text-body2(for="yuzdo-proxy-address") Адрес прокси
								q-input(
									for="yuzdo-proxy-address",
									v-model="draft.proxyAddress",
									outlined dense,
									:readonly="readOnly"
								)
							.yuzdo-field
								label.text-body2(for="yuzdo-proxy-login") Логин прокси
								q-input(
									for="yuzdo-proxy-login",
									v-model="draft.proxyLogin",
									autocomplete="off",
									outlined dense,
									:readonly="readOnly"
								)
							.yuzdo-field
								label.text-body2(for="yuzdo-proxy-password") Пароль прокси
								q-input(
									for="yuzdo-proxy-password",
									v-model="draft.proxyPassword",
									type="password",
									autocomplete="new-password",
									outlined dense,
									:readonly="readOnly"
								)
					q-banner.bg-red-1.rounded-borders.q-mt-md(v-if="formSaveError", dense, role="status")
						| Не удалось сохранить подключение. {{ formSaveError }}
					.row.justify-end.q-gutter-sm.q-mt-md
						q-btn(
							flat no-caps color="primary",
							label="Отмена",
							:disable="readOnly || (!creating && !dirty)",
							@click="cancelForm"
						)
						q-btn(
							unelevated no-caps color="primary",
							type="submit",
							:disable="readOnly || (!creating && !dirty)",
							:label="creating ? 'Создать подключение' : 'Сохранить'"
						)

				.yuzdo-empty.text-center(v-else-if="!selected")
					q-icon.text-primary(name="mdi-connection", size="36px")
					h3.text-h6.q-mt-sm.q-mb-xs Нет подключений
					q-btn.q-mt-md(
						unelevated no-caps color="primary",
						icon="mdi-plus",
						label="Добавить первое подключение",
						:disable="readOnly",
						@click="openCreate"
					)
				YuzdoOrganizations(
					v-else-if="activeTab === 'organizations'",
					:key="selected.id",
					:connection-id="selected.id",
					:login="selected.settings.login.trim()",
					:read-only="readOnly",
					@parameters="selectTab('parameters')"
				)
				YuzdoPartners(
					v-else-if="activeTab === 'partners'",
					:key="`partners-${selected.id}`",
					:connection-id="selected.id",
					:login="selected.settings.login.trim()",
					:read-only="readOnly",
					@parameters="selectTab('parameters')",
					@organizations="selectTab('organizations')"
				)
				YuzdoRules(
					v-else-if="activeTab === 'rules'",
					ref="tabEditor",
					:key="`rules-${selected.id}`",
					:connection-id="selected.id",
					:read-only="readOnly"
				)
				YuzdoServices(
					v-else-if="activeTab === 'services'",
					ref="tabEditor",
					:key="`services-${selected.id}`",
					:connection-id="selected.id",
					:read-only="readOnly"
				)

	q-dialog(v-model="deleteDialog", backdrop-filter="blur(4px) saturate(150%)")
		q-card.yuzdo-confirmation
			q-btn.close(round color="negative", icon="mdi-close", title="Закрыть", v-close-popup)
			q-card-section
				.text-h6 Удалить подключение?
				.text-body2.q-mt-sm
					| Подключение «{{ pendingDelete?.name }}» и его настройки будут удалены.
				q-banner.bg-red-1.rounded-borders.q-mt-sm(v-if="deleteSaveError", dense, role="status")
					| Не удалось удалить подключение. {{ deleteSaveError }}
			q-card-actions(align="right")
				q-btn(flat no-caps color="primary", label="Отмена", v-close-popup)
				q-btn(unelevated no-caps color="negative", label="Удалить", @click="deleteConnection")

	q-dialog(
		v-model="discardDialog",
		backdrop-filter="blur(4px) saturate(150%)",
		@hide="finishDiscard"
	)
		q-card.yuzdo-confirmation
			q-btn.close(round color="negative", icon="mdi-close", title="Закрыть", v-close-popup)
			q-card-section
				.text-h6 Несохранённые изменения
				.text-body2.q-mt-sm При переходе введённые данные будут потеряны.
			q-card-actions(align="right")
				q-btn(flat no-caps color="primary", label="Продолжить правку", v-close-popup)
				q-btn(
					unelevated no-caps color="negative",
					label="Отбросить и перейти",
					@click="discardConfirmed = true",
					v-close-popup
				)
</template>

<style scoped lang="scss">
:global(.q-page-container:has(> #cont > .yuzdo-operators)) {
	display: flex;
	flex-direction: column;
	height: 100dvh;
}

:global(.q-page-container > #cont:has(> .yuzdo-operators)) {
	flex: 1;
	min-height: 0;
}

.yuzdo-operators,
.yuzdo-workspace {
	height: 100%;
}

.yuzdo-workspace :deep(.q-separator),
.yuzdo-workspace > :deep(.q-splitter__separator) {
	background-color: var(--my-border-color);
	border-color: var(--my-border-color);
}

.yuzdo-workspace--collapsed > :deep(.q-splitter__separator) {
	display: none;
}

.yuzdo-sidebar {
	display: flex;
	flex-direction: column;
	height: 100%;
	padding: 0.25rem 1rem 0.5rem 0;
}

.yuzdo-connections {
	min-height: 0;
	overflow-y: auto;
}

.yuzdo-sidebar-actions {
	position: relative;
	flex: none;
	min-height: 3rem;
}

.yuzdo-sidebar-add {
	position: absolute;
	right: 0.25rem;
	bottom: 0;
}

.yuzdo-connection {
	border-radius: var(--rad);
}

.yuzdo-connection--selected {
	background: var(--dvviolet);
	color: var(--dark2);
}

.no-touch .yuzdo-connection--selected:hover:not(:focus-visible) > :deep(.q-focus-helper) {
	opacity: 0;
}

.yuzdo-proxy {
	border-bottom: 1px solid var(--my-border-color);
}

.yuzdo-proxy-address {
	grid-column: 1 / -1;
}

.yuzdo-editor {
	padding-left: 1.5rem;
}

.yuzdo-workspace--collapsed .yuzdo-editor {
	padding-left: 0;
}

.yuzdo-editor-header {
	min-height: 2.75rem;
	margin-bottom: 0.75rem;
}

.yuzdo-form {
	max-width: 46rem;
	padding: 1.25rem 0 0.5rem;
}

.yuzdo-fields {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 16rem), 1fr));
	gap: 1rem;
	align-items: start;
}

.yuzdo-field > label {
	display: block;
	margin-bottom: 0.25rem;
}

.yuzdo-empty {
	display: grid;
	justify-items: center;
	place-content: center;
	min-height: 18rem;
	padding: 1rem;
}

.yuzdo-confirmation {
	width: min(28rem, calc(100vw - 5rem));
}

@media (max-width: 599px) {
	.yuzdo-workspace {
		flex-direction: column;
	}

	.yuzdo-workspace > :deep(.q-splitter__before) {
		width: 100% !important;
		height: auto;
		max-height: 45%;
	}

	.yuzdo-workspace > :deep(.q-splitter__separator) {
		display: none;
	}

	.yuzdo-workspace > :deep(.q-splitter__after) {
		height: auto;
		min-height: 0;
	}

	.yuzdo-sidebar {
		height: auto;
		padding-right: 0;
		padding-bottom: 1rem;
	}

	.yuzdo-editor {
		padding-left: 0;
	}
}
</style>
