<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useQuasar } from 'quasar'
import {
	divisionsInDocsvision,
	organizationsInDocsvision,
	recipientGroups,
	useYuzdoOrganizations,
	type MailboxReceiving,
	type OrganizationLoadResult,
	type OrganizationMapping,
	type YuzdoMailbox,
	type YuzdoOrganization,
} from '@/stores/yuzdoOrganizations'
import YuzdoCellValue from './YuzdoCellValue.vue'
import YuzdoDirectoryCell from './YuzdoDirectoryCell.vue'

const props = defineProps<{ connectionId: string; login: string; readOnly: boolean }>()
const emit = defineEmits<{ parameters: [] }>()
const $q = useQuasar()
const store = useYuzdoOrganizations()
const directoryState = store.directoryFor(props.connectionId)
const directory = computed(() => directoryState.data)
const expanded = ref(new Set<string>())
const locked = computed(() => props.readOnly || directoryState.loading)
const stale = computed(() =>
	directory.value.syncedAt !== null && directory.value.syncedLogin !== props.login
)
const syncDateFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'short', timeStyle: 'short' })
const synchronizedAt = computed(() =>
	directory.value.syncedAt === null ? '' : syncDateFormat.format(directory.value.syncedAt)
)

type TableRow = { key: string } & (
	| { kind: 'organization'; source: YuzdoOrganization }
	| { kind: 'division'; source: YuzdoOrganization['divisions'][number] }
)
type CellField = keyof OrganizationMapping | 'defaultSender'
const failedCell = ref<{ source: TableRow['source']; field: CellField; error: string }>()

function cellFailed(source: TableRow['source'], field: CellField) {
	return failedCell.value?.source === source && failedCell.value.field === field
}

function saveCell(
	source: TableRow['source'],
	field: CellField,
	change: () => void,
	revert: () => void
) {
	const error = store.saveChange(props.connectionId, change, revert)
	failedCell.value = error ? { source, field, error } : undefined
	return !error
}

const rows = computed(() => {
	const result: TableRow[] = []
	for (const organization of directory.value.organizations) {
		result.push({ key: organization.id, kind: 'organization', source: organization })
		if (expanded.value.has(organization.id)) {
			result.push(...organization.divisions.map((division): TableRow => ({
				key: `${organization.id}-division-${division.id}`,
				kind: 'division',
				source: division,
			})))
		}
	}
	return result
})

function toggleDivisions(id: string) {
	if (expanded.value.has(id)) expanded.value.delete(id)
	else expanded.value.add(id)
}

let dismissUndo: (() => void) | undefined

function clearUndo() {
	dismissUndo?.()
	dismissUndo = undefined
}

function offerUndo(message: string, handler: () => void) {
	clearUndo()
	const dismiss = $q.notify({
		message,
		icon: 'mdi-check',
		timeout: 6000,
		group: false,
		actions: [{
			label: 'Отменить',
			color: 'white',
			handler: () => {
				if (dismissUndo !== dismiss || locked.value) return
				dismissUndo = undefined
				handler()
			},
		}],
	})
	dismissUndo = dismiss
}

onBeforeUnmount(clearUndo)
watch(locked, (value) => { if (value) clearUndo() })

function otherDefaultSender(organization: YuzdoOrganization, matchId: string | null) {
	if (matchId === null) return

	return directory.value.organizations.find((item) =>
		item !== organization && item.matchId === matchId && item.defaultSender
	)
}

function hasSingleMailbox(organization: YuzdoOrganization) {
	const { matchId } = organization
	return matchId !== null && !directory.value.organizations.some((item) =>
		item !== organization && item.matchId === matchId
	)
}

function setMapping(
	source: TableRow['source'],
	field: keyof OrganizationMapping,
	value: string | null
) {
	const previous = source[field]
	if (locked.value || source.missing || previous === value) return

	const displaced = field === 'matchId' && 'mailbox' in source && source.defaultSender
		&& (!value || !previous || otherDefaultSender(source, value)) ? source : undefined
	const change = () => {
		if (displaced) displaced.defaultSender = false
		source[field] = value
	}
	const revert = () => {
		source[field] = previous
		if (displaced) displaced.defaultSender = true
	}
	if (!saveCell(source, field, change, revert)) return

	const message = field === 'matchId'
		? (value === null ? 'Сопоставление снято' : 'Сопоставление сохранено')
		: (value === null ? 'Группа получателей снята' : 'Группа получателей назначена')
	offerUndo(message, () => saveCell(source, field, revert, change))
}

function setDefaultSender(organization: YuzdoOrganization, checked: boolean) {
	const previous = organization.defaultSender
	if (locked.value || organization.missing || !organization.matchId || previous === checked) return
	if (hasSingleMailbox(organization)) return

	const previousSender = checked ? otherDefaultSender(organization, organization.matchId) : undefined
	const change = () => {
		if (previousSender) previousSender.defaultSender = false
		organization.defaultSender = checked
	}
	const revert = () => {
		organization.defaultSender = previous
		if (previousSender) previousSender.defaultSender = true
	}
	if (!saveCell(organization, 'defaultSender', change, revert)) return

	offerUndo(
		checked ? 'Ящик назначен отправителем по умолчанию' : 'Ящик по умолчанию снят',
		() => saveCell(organization, 'defaultSender', revert, change)
	)
}

const periodChoices: { value: MailboxReceiving['period']; label: string }[] = [
	{ value: 'all', label: 'Все события' },
	{ value: 'since', label: 'С указанной даты' },
	{ value: 'new', label: 'Только новые события' },
]
const period = ref<MailboxReceiving['period']>('new')
const startDate = ref('')
const dateRequired = (value: string) => Boolean(value) || 'Укажите дату'

function receivingPeriod(receiving: MailboxReceiving) {
	return receiving.period === 'since'
		? `С ${receiving.date.split('-').reverse().join('.')}`
		: periodChoices.find(({ value }) => value === receiving.period)?.label
}

function clickReceivingChip(event: KeyboardEvent) {
	if (event.currentTarget instanceof HTMLElement) event.currentTarget.click()
}

type MailboxAction = 'activate' | 'reactivate' | 'disable'
type Dialog = { kind: MailboxAction; mailbox: YuzdoMailbox }
	| { kind: 'refresh'; result: OrganizationLoadResult }

const dialog = ref<Dialog>()
const dialogOpen = ref(false)
const dialogSaveError = ref('')
watch(directory, () => {
	clearUndo()
	failedCell.value = undefined
	dialogOpen.value = false
})
const dialogLabels = {
	activate: { title: 'Активировать получение документов', action: 'Активировать' },
	reactivate: { title: 'Повторно активировать получение', action: 'Активировать' },
	disable: { title: 'Отключить получение документов', action: 'Отключить получение' },
	refresh: { title: 'Обновить список организаций?', action: 'Обновить список' },
}
const expansionLabels = {
	close: 'Свернуть подразделения',
	open: 'Раскрыть подразделения',
}

function openMailboxDialog(kind: MailboxAction, mailbox: YuzdoMailbox) {
	if (locked.value) return

	period.value = mailbox.receiving?.period ?? 'new'
	startDate.value = mailbox.receiving?.period === 'since' ? mailbox.receiving.date : ''
	dialogSaveError.value = ''
	dialog.value = { kind, mailbox }
	dialogOpen.value = true
}

function requestLoad(result: OrganizationLoadResult) {
	if (locked.value) return

	if (directory.value.syncedAt === null) {
		failedCell.value = undefined
		void store.load(props.connectionId, props.login, result)
	} else {
		dialog.value = { kind: 'refresh', result }
		dialogOpen.value = true
	}
}

function applyDialog() {
	const action = dialog.value
	if (!action || locked.value) return

	if (action.kind === 'refresh') {
		failedCell.value = undefined
		void store.load(props.connectionId, props.login, action.result)
		dialogOpen.value = false
		return
	}

	const previous = action.mailbox.receiving
	const next: MailboxReceiving | null = action.kind === 'disable' ? null
		: period.value === 'since' ? { period: 'since', date: startDate.value }
			: { period: period.value }
	dialogSaveError.value = store.saveChange(
		props.connectionId,
		() => { action.mailbox.receiving = next },
		() => { action.mailbox.receiving = previous }
	)
	if (!dialogSaveError.value) dialogOpen.value = false
}
</script>

<template lang="pug">
.yuzdo-organizations.q-pt-md
	.row.items-center.q-gutter-sm.q-mb-md
		q-btn-dropdown(
			split unelevated no-caps color="primary",
			:icon="directory.syncedAt === null ? 'mdi-download' : 'mdi-refresh'",
			:label="directory.syncedAt === null ? 'Загрузить организации' : 'Обновить список'",
			:loading="directoryState.loading",
			:disable="locked",
			@click="requestLoad('sample')"
		)
			q-list(dense)
				q-item(clickable v-close-popup @click="requestLoad('access-error')")
					q-item-section Имитировать ошибку доступа
				q-item(clickable v-close-popup @click="requestLoad('empty')")
					q-item-section Имитировать пустой список
		.yuzdo-sync-summary.text-caption.text-grey-8(v-if="synchronizedAt")
			| Последние изменения: {{ synchronizedAt }}
			span(v-if="rows.length")  · {{ directory.summary }}

	q-banner.bg-red-1.rounded-borders.q-mb-md(v-if="directoryState.accessError", dense inline-actions)
		template(#avatar)
			q-icon(name="mdi-alert-circle-outline", color="negative")
		| Оператор отклонил запрос. Проверьте реквизиты подключения и повторите загрузку.
		template(#action)
			q-btn(flat no-caps color="primary", label="Перейти в параметры", @click="emit('parameters')")
	q-banner.bg-red-1.rounded-borders.q-mb-md(
		v-if="directoryState.saveError",
		dense, role="status"
	) Не удалось сохранить список. {{ directoryState.saveError }}
	q-banner.bg-amber-1.rounded-borders.q-mb-md(v-if="stale", dense)
		template(#avatar)
			q-icon(name="mdi-alert-outline", color="warning")
		| Показаны данные прежней учётной записи. Обновите список организаций.
	q-banner.bg-amber-1.rounded-borders.q-mb-md(
		v-if="directory.organizations.some(({ missing }) => missing)",
		dense
	)
		| Организации с пометкой «Проверьте» отсутствуют в последнем ответе оператора.

	.yuzdo-organizations-empty(v-if="!rows.length && !directoryState.accessError")
		q-icon.text-grey-7(name="mdi-domain", size="36px")
		p.q-mt-sm.q-mb-none(v-if="directoryState.loading", role="status") Загрузка организаций…
		p.q-mt-sm.q-mb-none(v-else-if="directory.syncedAt !== null") Оператор вернул пустой список.
		p.q-mt-sm.q-mb-none(v-else) Организации и ящики ещё не загружены.

	q-markup-table.yuzdo-organization-table(v-else-if="rows.length", flat dense wrap-cells separator="cell")
		colgroup
			col
			col
			col
			col(style="width: 40px")
			col
			col
			col
			col
			col(style="width: 180px")
			col(style="width: 80px")
		thead
			tr
				th.yuzdo-tax-column.text-left(scope="col") ИНН
				th.yuzdo-tax-column.yuzdo-kpp-column.text-left(scope="col") КПП
				th.text-left(scope="col") Организация у оператора
				th.yuzdo-organization-gap
				th.text-left(scope="col") Организация в Docsvision
				th.text-left(scope="col") Получение документов
				th.text-left(scope="col") Группа получателей
				th.text-left(scope="col") Ящик
				th.text-left(scope="col") Идентификатор ящика
				th.text-center.q-px-xs(scope="col") Ящик по умолчанию
		tbody
			tr(
				v-for="row in rows",
				:key="row.key",
				:class="{ 'yuzdo-division-row': row.kind === 'division' }"
			)
				td
					YuzdoCellValue(:value="row.source.inn")
				td
					YuzdoCellValue(:value="row.source.kpp")
				td
					.row.items-center.no-wrap(v-if="row.kind === 'organization'")
						q-btn(
							v-if="row.source.divisions.length",
							flat round dense size="sm",
							:icon="expanded.has(row.source.id) ? 'mdi-chevron-down' : 'mdi-chevron-right'",
							:title="expanded.has(row.source.id) ? expansionLabels.close : expansionLabels.open",
							:aria-expanded="expanded.has(row.source.id)",
							@click="toggleDivisions(row.source.id)"
						)
						YuzdoCellValue(:value="row.source.name")
					div(v-else, :style="{ paddingLeft: `${0.75 + 0.75 * row.source.depth}rem` }")
						YuzdoCellValue(:value="row.source.name")
					q-badge(v-if="row.source.missing", outline color="negative") Проверьте
				td.yuzdo-organization-gap.q-td--no-hover.text-center.q-px-none
					q-icon(name="mdi-arrow-right-thick", color="primary", size="16px", aria-hidden="true")
				td
					YuzdoDirectoryCell(
						:model-value="row.source.matchId",
						:options="row.kind === 'organization' ? organizationsInDocsvision : divisionsInDocsvision",
						:prompt="row.kind === 'organization' ? 'Выбрать организацию' : 'Выбрать подразделение'",
						:read-only="locked || row.source.missing",
						@update:model-value="setMapping(row.source, 'matchId', $event)"
					)
					.yuzdo-save-error.text-caption.text-negative(v-if="cellFailed(row.source, 'matchId')", role="status")
						| Не удалось сохранить. {{ failedCell?.error }}
				template(v-if="row.kind === 'organization'")
					td
						q-badge(
							v-if="locked || row.source.missing",
							:color="row.source.mailbox.receiving ? 'positive' : 'grey-3'",
							:text-color="row.source.mailbox.receiving ? 'white' : 'dark'"
						) {{ row.source.mailbox.receiving ? 'Включено' : 'Выключено' }}
						.inline-block(v-else-if="row.source.mailbox.receiving")
							q-chip.q-ma-none(
								clickable dense color="positive" text-color="white",
								icon-right="mdi-menu-down" label="Включено",
								aria-haspopup="menu",
								@keyup.enter.space.prevent="clickReceivingChip"
							)
							q-menu
								q-list(dense)
									q-item(
										clickable v-close-popup,
										@click="openMailboxDialog('reactivate', row.source.mailbox)"
									)
										q-item-section Повторно активировать
									q-item(
										clickable v-close-popup,
										@click="openMailboxDialog('disable', row.source.mailbox)"
									)
										q-item-section Отключить получение
						q-chip.q-ma-none(
							v-else,
							clickable dense,
							color="grey-3" text-color="dark" icon-right="mdi-menu-down" label="Выключено",
							@keyup.space.prevent="openMailboxDialog('activate', row.source.mailbox)",
							@click="openMailboxDialog('activate', row.source.mailbox)"
						)
						div.text-caption.text-grey-8(v-if="row.source.mailbox.receiving")
							| {{ receivingPeriod(row.source.mailbox.receiving) }}
				td(v-else)
				td
					YuzdoDirectoryCell(
						:model-value="row.source.groupId",
						:options="recipientGroups",
						:read-only="locked || row.source.missing",
						prompt="Выбрать группу",
						@update:model-value="setMapping(row.source, 'groupId', $event)"
					)
					.yuzdo-save-error.text-caption.text-negative(v-if="cellFailed(row.source, 'groupId')", role="status")
						| Не удалось сохранить. {{ failedCell?.error }}
				template(v-if="row.kind === 'organization'")
					td
						YuzdoCellValue(:value="row.source.mailbox.name")
					td.yuzdo-mailbox-id
						YuzdoCellValue(:value="row.source.mailbox.id", truncate="middle")
					td.text-center
						q-checkbox(
							dense,
							:model-value="hasSingleMailbox(row.source) || Boolean(row.source.matchId && row.source.defaultSender)",
							:disable="locked || row.source.missing || !row.source.matchId || hasSingleMailbox(row.source)",
							:title="hasSingleMailbox(row.source) ? 'Единственный ящик организации' : row.source.matchId ? `Ящик по умолчанию для ${row.source.name}` : 'Сначала сопоставьте организацию'",
							@update:model-value="setDefaultSender(row.source, $event === true)"
						)
						.yuzdo-save-error.text-caption.text-negative(v-if="cellFailed(row.source, 'defaultSender')", role="status")
							| Не удалось сохранить. {{ failedCell?.error }}
				template(v-else)
					td
					td
					td

	q-dialog(v-model="dialogOpen", backdrop-filter="blur(4px) saturate(150%)")
		q-card.yuzdo-organization-dialog(v-if="dialog")
			q-btn.close(round color="negative", icon="mdi-close", title="Закрыть", v-close-popup)
			q-form(@submit="applyDialog")
				q-card-section
					.text-h6 {{ dialogLabels[dialog.kind].title }}
					.text-body2.text-grey-8(v-if="dialog.kind !== 'refresh'") {{ dialog.mailbox.name }}
				q-card-section.q-pt-none(v-if="dialog.kind === 'refresh'")
					| Список будет заново загружен по сохранённым параметрам подключения.
				q-card-section.q-pt-none(v-else-if="dialog.kind === 'disable'")
					| Приём документов и ответов из этого ящика остановится.
				q-card-section.q-pt-none(v-else)
					.text-subtitle2.q-mb-sm Период получения
					q-option-group(v-model="period", :options="periodChoices", color="primary")
					q-input.q-mt-md(
						v-if="period === 'since'",
						v-model="startDate",
						type="date",
						label="Дата начала",
						outlined dense stack-label hide-bottom-space lazy-rules,
						:rules="[dateRequired]"
					)
				q-card-section.q-pt-none(v-if="dialog.kind !== 'refresh' && dialogSaveError")
					q-banner.bg-red-1(dense, role="status")
						| Не удалось сохранить. {{ dialogSaveError }}
				q-card-actions(align="right")
					q-btn(flat no-caps color="primary", label="Отмена", v-close-popup)
					q-btn(
						unelevated no-caps type="submit",
						:color="dialog.kind === 'disable' ? 'negative' : 'primary'",
						:label="dialogLabels[dialog.kind].action",
						:disable="locked"
					)
</template>

<style scoped lang="scss">
.yuzdo-sync-summary {
	margin-left: 50px;
}

.yuzdo-save-error {
	white-space: normal;
}

.yuzdo-organizations-empty {
	display: grid;
	place-content: center;
	justify-items: center;
	min-height: 12rem;
	padding: 1rem;
	text-align: center;
	color: var(--dark2);
}

.yuzdo-organization-table {
	--yuzdo-cell-background: #fff;
	background: transparent;

	&.q-dark {
		--yuzdo-cell-background: var(--q-dark);
	}
}

.yuzdo-organization-table :deep(table) {
	table-layout: auto;
	min-width: 71rem;
}

.yuzdo-organization-table :deep(th),
.yuzdo-organization-table :deep(td) {
	padding: 0.4rem 0.5rem;
}

.yuzdo-organization-table :deep(th) {
	white-space: normal;
	font-weight: 600;
}

.yuzdo-tax-column {
	box-sizing: content-box;
	width: 100px;
}

.yuzdo-kpp-column {
	width: 95px;
}

.yuzdo-mailbox-id :deep(.yuzdo-cell-value) {
	contain: inline-size;
}

.yuzdo-organization-table :deep(:is(th, td):not(.yuzdo-organization-gap)) {
	background-color: var(--yuzdo-cell-background);
}

.yuzdo-organization-gap {
	background-color: transparent;
}

.yuzdo-division-row {
	--yuzdo-cell-background: var(--bgLight, #edf0f8);
}

.yuzdo-organization-dialog {
	width: min(28rem, calc(100vw - 5rem));
}
</style>
