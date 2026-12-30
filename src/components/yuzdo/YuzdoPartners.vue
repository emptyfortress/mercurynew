<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useQuasar, type QTableColumn } from 'quasar'
import { useYuzdoOrganizations } from '@/stores/yuzdoOrganizations'
import {
	partnerDivisionsInDocsvision,
	partnerLabelsById,
	partnersInDocsvision,
	partnerSearchText,
	partnerUnmatched,
	useYuzdoPartners,
	type PartnerCatalogEntry,
	type PartnerLoadResult,
	type YuzdoPartner,
} from '@/stores/yuzdoPartners'
import YuzdoCellValue from './YuzdoCellValue.vue'
import YuzdoDirectoryCell from './YuzdoDirectoryCell.vue'

const props = defineProps<{ connectionId: string; login: string; readOnly: boolean }>()
const emit = defineEmits<{ parameters: []; organizations: [] }>()
const $q = useQuasar()
const store = useYuzdoPartners()
const directoryState = store.directoryFor(props.connectionId)
const directory = computed(() => directoryState.data)
const view = store.viewFor(props.connectionId)
const ownDirectory = useYuzdoOrganizations().directoryFor(props.connectionId)
const locked = computed(() => props.readOnly || directoryState.loading)
const unmatchedCount = computed(() => directory.value.partners.filter(partnerUnmatched).length)
const stale = computed(() =>
	directory.value.syncedAt !== null && directory.value.syncedLogin !== props.login
)
const syncDateFormat = new Intl.DateTimeFormat('ru', { dateStyle: 'short', timeStyle: 'short' })
const synchronizedAt = computed(() =>
	directory.value.syncedAt === null ? '' : syncDateFormat.format(directory.value.syncedAt)
)

const columns: QTableColumn<YuzdoPartner>[] = [
	{ name: 'inn', label: 'ИНН', field: 'inn', align: 'left',
		headerClasses: 'yuzdo-tax-column' },
	{ name: 'kpp', label: 'КПП', field: 'kpp', align: 'left',
		headerClasses: 'yuzdo-tax-column yuzdo-kpp-column' },
	{ name: 'operator', label: 'Контрагент у оператора', field: 'name', align: 'left' },
	{ name: 'mapping', label: '', field: 'matchId', align: 'center',
		headerStyle: 'width: 40px', headerClasses: 'yuzdo-partner-gap' },
	{ name: 'docsvision', label: 'Контрагент в Docsvision', field: 'matchId', align: 'left' },
	{ name: 'mailbox', label: 'Ящик получателя', field: (row) => row.mailbox.name, align: 'left' },
	{ name: 'id', label: 'Идентификатор ящика', field: (row) => row.mailbox.id, align: 'left',
		headerStyle: 'box-sizing: border-box; width: 180px' },
	{ name: 'default', label: 'Ящик по умолчанию', field: 'defaultReceiver', align: 'center',
		headerStyle: 'width: 80px', headerClasses: 'q-px-xs' },
]
const pageSizes = [20, 50, 100]
const paginationLabel = (first: number, last: number, total: number) => `${first}–${last} из ${total}`
const heldPartner = ref<{ id: string; query: string }>()
type PartnerRow = YuzdoPartner | YuzdoPartner['divisions'][number]
type CellField = 'matchId' | 'defaultReceiver'
const failedCell = ref<{ target: PartnerRow; field: CellField; error: string }>()

function cellFailed(target: PartnerRow, field: CellField) {
	return failedCell.value?.target === target && failedCell.value.field === field
}

function saveCell(target: PartnerRow, field: CellField, change: () => void, revert: () => void) {
	const error = store.saveChange(props.connectionId, change, revert)
	failedCell.value = error ? { target, field, error } : undefined
	return !error
}

const heldPartnerId = computed(() =>
	view.onlyUnmatched && heldPartner.value?.query === view.query
		? heldPartner.value.id
		: undefined
)

const alphabet = [...'АБВГДЕЁЖЗИЙКЛМНОПРСТУФХЦЧШЩЪЫЬЭЮЯ']

function nameInitial(name: string) {
	const organizationName = name.trimStart().replace(/^(?:ООО|АО|ПАО|ОАО|ЗАО|ИП)\s+/iu, '')
	return organizationName.replace(/^[«"„“]?\s*/u, '').charAt(0).toLocaleUpperCase('ru')
}

const availableInitials = computed(() =>
	new Set(directory.value.partners.map(({ name }) => nameInitial(name)))
)

function selectInitial(initial: string, extendSelection: boolean) {
	if (!extendSelection) {
		view.initials = [initial]
		return
	}

	view.initials = view.initials.includes(initial)
		? view.initials.filter((letter) => letter !== initial)
		: [...view.initials, initial]
}

function showAllPartners() {
	view.initials = []
	view.query = ''
	view.onlyUnmatched = false
}

const allPartnersSelected = computed(() =>
	!view.initials.length && !view.query.trim() && !view.onlyUnmatched
)

const searchRows = computed(() => {
	const tokens = partnerSearchText(view.query).trim().split(/\s+/).filter(Boolean)
	return directory.value.partners.filter((part) => {
		if (view.initials.length && !view.initials.includes(nameInitial(part.name))) return false
		if (part.id === heldPartnerId.value) return true
		if (!tokens.length) return true

		const text = partnerSearchText(
			part.name, partnerLabelsById.get(part.matchId ?? ''), part.inn, part.kpp,
			part.mailbox.id, part.mailbox.name,
			...part.divisions.flatMap(({ name, matchId, inn, kpp }) =>
				[name, partnerLabelsById.get(matchId ?? ''), inn, kpp]
			)
		)
		return tokens.every((token) => text.includes(token))
	})
})

const searchUnmatchedCount = computed(() => searchRows.value.filter(partnerUnmatched).length)
const rows = computed(() =>
	view.onlyUnmatched
		? searchRows.value.filter((part) => part.id === heldPartnerId.value || partnerUnmatched(part))
		: searchRows.value
)

watch(
	[() => view.query, () => view.initials, () => view.onlyUnmatched],
	() => { view.pagination.page = 1 }
)

function toggle(expanded: Set<string>, id: string) {
	if (expanded.has(id)) expanded.delete(id)
	else expanded.add(id)
}

function senderBoxes(partner: YuzdoPartner) {
	return ownDirectory.data.organizations.filter(({ id, missing }) =>
		!missing && partner.mailbox.senderIds.includes(id)
	)
}

let dismissUndo: (() => void) | undefined

function clearUndo() {
	const dismiss = dismissUndo
	dismissUndo = undefined
	heldPartner.value = undefined
	dismiss?.()
}

function offerUndo(message: string, handler: () => void, holdId?: string) {
	clearUndo()
	if (holdId) heldPartner.value = { id: holdId, query: view.query }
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
				handler()
				dismissUndo = undefined
				heldPartner.value = undefined
			},
		}],
		onDismiss: () => {
			if (dismissUndo !== dismiss) return
			dismissUndo = undefined
			heldPartner.value = undefined
		},
	})
	dismissUndo = dismiss
}

onBeforeUnmount(clearUndo)
watch(locked, (value) => { if (value) clearUndo() })
watch(directory, () => {
	clearUndo()
	failedCell.value = undefined
})

function otherDefaultReceiver(partner: YuzdoPartner, matchId: string | null) {
	if (matchId === null) return

	return directory.value.partners.find((part) =>
		part.id !== partner.id && part.matchId === matchId && part.defaultReceiver
	)
}

function setMatch(
	partner: YuzdoPartner,
	target: PartnerRow,
	value: string | null
) {
	const previous = target.matchId
	if (locked.value || partner.missing || previous === value) return

	const wasUnmatched = partnerUnmatched(partner)
	const displaced = target === partner && partner.defaultReceiver
		&& (!value || !previous || Boolean(otherDefaultReceiver(partner, value)))
	const change = () => {
		if (displaced) partner.defaultReceiver = false
		target.matchId = value
	}
	const revert = () => {
		target.matchId = previous
		if (displaced) partner.defaultReceiver = true
	}
	if (!saveCell(target, 'matchId', change, revert)) return

	const nowMatched = wasUnmatched && !partnerUnmatched(partner)
	const label = value ? partnerLabelsById.get(value) : undefined
	offerUndo(
		label ? `Сопоставлено с ${label}` : 'Сопоставление снято',
		() => {
			if (saveCell(target, 'matchId', revert, change)) return
			$q.notify({ type: 'negative', message: `Не удалось отменить. ${failedCell.value?.error ?? ''}` })
		},
		nowMatched && view.onlyUnmatched ? partner.id : undefined
	)
}

function setDefaultReceiver(partner: YuzdoPartner, checked: boolean) {
	const previous = partner.defaultReceiver
	if (locked.value || partner.missing || !partner.matchId || previous === checked) return

	const other = checked ? otherDefaultReceiver(partner, partner.matchId) : undefined
	const change = () => {
		if (other) other.defaultReceiver = false
		partner.defaultReceiver = checked
	}
	const revert = () => {
		partner.defaultReceiver = previous
		if (other) other.defaultReceiver = true
	}
	if (!saveCell(partner, 'defaultReceiver', change, revert)) return

	offerUndo(
		checked ? 'Ящик получателя по умолчанию назначен' : 'Отметка по умолчанию снята',
		() => saveCell(partner, 'defaultReceiver', revert, change)
	)
}

const dialog = ref<PartnerLoadResult | 'single'>('sample')
const dialogOpen = ref(false)
const singleSelection = ref<PartnerCatalogEntry | null>(null)
const singleOptions = shallowRef(partnersInDocsvision)
const singleError = ref('')
watch(singleSelection, () => { singleError.value = '' })

function filterSingleOptions(value: string, update: (apply: () => void) => void) {
	const query = partnerSearchText(value).trim()
	update(() => {
		singleOptions.value = partnersInDocsvision.filter(({ label, inn, kpp }) =>
			partnerSearchText(label, inn, kpp).includes(query)
		)
	})
}

function requestLoad(result: PartnerLoadResult) {
	if (locked.value) return
	if (!directory.value.loadedAll) {
		failedCell.value = undefined
		void store.load(props.connectionId, props.login, result)
		return
	}
	dialog.value = result
	dialogOpen.value = true
}

function openSingleLoad() {
	if (locked.value) return
	singleSelection.value = null
	singleOptions.value = partnersInDocsvision
	singleError.value = ''
	failedCell.value = undefined
	directoryState.saveError = ''
	dialog.value = 'single'
	dialogOpen.value = true
}

async function applyDialog() {
	if (locked.value) return
	if (dialog.value !== 'single') {
		failedCell.value = undefined
		void store.load(props.connectionId, props.login, dialog.value)
		dialogOpen.value = false
		return
	}

	const selection = singleSelection.value
	if (!selection) return
	singleError.value = ''
	const partner = await store.loadOne(props.connectionId, props.login, selection)
	if (partner === null) {
		singleError.value = 'Оператор не нашёл контрагента по указанным ИНН и КПП.'
	}
	if (directoryState.saveError) {
		singleError.value = `Не удалось сохранить контрагента. ${directoryState.saveError}`
		directoryState.saveError = ''
	}
	if (!partner) return

	dialogOpen.value = false
	view.initials = []
	view.onlyUnmatched = false
	view.query = partner.mailbox.id
	$q.notify({ message: directory.value.summary, icon: 'mdi-check' })
}
</script>

<template lang="pug">
.yuzdo-partners.q-pt-md
	.row.items-center.q-gutter-sm.q-mb-md
		q-btn-dropdown(
			split unelevated no-caps color="primary",
			:icon="directory.loadedAll ? 'mdi-refresh' : 'mdi-download'",
			:label="directory.loadedAll ? 'Обновить список' : 'Загрузить контрагентов'",
			:loading="directoryState.loading && (!dialogOpen || dialog !== 'single')",
			:disable="locked",
			@click="requestLoad('sample')"
		)
			q-list(dense)
				q-item(clickable v-close-popup @click="requestLoad('access-error')")
					q-item-section Имитировать ошибку доступа
				q-item(clickable v-close-popup @click="requestLoad('empty')")
					q-item-section Имитировать пустой список
		q-btn(
			outline no-caps color="primary" icon="mdi-account-plus-outline" label="Загрузить одного",
			:disable="locked", @click="openSingleLoad"
		)
		.row.items-center(v-if="synchronizedAt")
			.text-body2.q-ml-sm
				| Всего #[strong {{ directory.partners.length }}] · Без сопоставления #[strong {{ unmatchedCount }}]
			.text-caption.text-grey-8.q-ml-md {{ synchronizedAt }} · {{ directory.summary }}
	.row.items-center.q-mb-md(v-if="directory.partners.length")
		q-chip(
			dense clickable color="primary" text-color="white",
			:label="`Все — ${directory.partners.length}`",
			:outline="!allPartnersSelected",
			:aria-pressed="allPartnersSelected",
			@click="showAllPartners"
		)
		q-chip(
			dense clickable color="primary" text-color="white",
			:label="`Без сопоставления — ${searchUnmatchedCount}`",
			:outline="!view.onlyUnmatched",
			:aria-pressed="view.onlyUnmatched",
			@click="view.onlyUnmatched = !view.onlyUnmatched"
		)
		q-chip(
			v-for="letter in alphabet",
			:key="letter",
			dense clickable,
			:label="letter",
			:color="view.initials.includes(letter) || availableInitials.has(letter) ? 'primary' : 'transparent'",
			:text-color="view.initials.includes(letter) ? 'white' : 'grey-8'",
			:outline="availableInitials.has(letter) && !view.initials.includes(letter)",
			:aria-pressed="view.initials.includes(letter)",
			@click="selectInitial(letter, $event.shiftKey)"
		)

	q-banner.bg-red-1.rounded-borders.q-mb-md(v-if="directoryState.accessError", dense inline-actions)
		template(#avatar)
			q-icon(name="mdi-alert-circle-outline", color="negative")
		| Оператор отклонил запрос. Проверьте параметры подключения и повторите загрузку.
		template(#action)
			q-btn(flat no-caps color="primary", label="Перейти в параметры", @click="emit('parameters')")
	q-banner.bg-red-1.rounded-borders.q-mb-md(
		v-if="directoryState.saveError",
		dense, role="status"
	) Не удалось сохранить список. {{ directoryState.saveError }}
	q-banner.bg-amber-1.rounded-borders.q-mb-md(v-if="stale", dense)
		| Показаны данные прежней учётной записи. Обновите список контрагентов.
	q-banner.bg-amber-1.rounded-borders.q-mb-md(
		v-if="directory.partners.some(({ missing }) => missing)",
		dense
	)
		| Строки с пометкой «Проверьте» отсутствуют в последнем ответе оператора.

	.yuzdo-partners-empty(v-if="!directory.partners.length")
		q-icon.text-grey-7(name="mdi-account-group-outline", size="36px")
		p.q-mt-sm.q-mb-none(v-if="directoryState.loading", role="status") Загрузка контрагентов…
		p.q-mt-sm.q-mb-none(v-else-if="directoryState.accessError") Данные пока недоступны.
		p.q-mt-sm.q-mb-none(v-else-if="directory.loadedAll") В справочнике пока нет контрагентов.
		p.q-mt-sm.q-mb-none(v-else) Контрагенты ещё не загружены.

	template(v-else)
		.row.items-center.q-gutter-sm.q-mb-md
			q-input.yuzdo-partners-search(
				dense outlined clearable,
				:model-value="view.query",
				placeholder="Название, ИНН, КПП или идентификатор ящика",
				@update:model-value="view.query = String($event ?? '')"
			)
				template(#prepend)
					q-icon(name="mdi-magnify")
		q-table.yuzdo-partner-table(
			flat dense wrap-cells separator="cell",
			:rows="rows",
			:columns="columns",
			row-key="id",
			v-model:pagination="view.pagination",
			:rows-per-page-options="pageSizes",
			:pagination-label="paginationLabel",
			rows-per-page-label="Строк на странице",
			no-data-label="По заданным условиям ничего не найдено."
		)
			template(#body="scope")
				q-tr(:props="scope", :key="scope.row.id")
					q-td(key="inn", :props="scope")
						YuzdoCellValue(:value="scope.row.inn")
					q-td(key="kpp", :props="scope")
						YuzdoCellValue(:value="scope.row.kpp")
					q-td(key="operator", :props="scope")
						.row.items-center.no-wrap
							q-btn(
								v-if="scope.row.divisions.length",
								flat round dense size="sm",
								:icon="view.expandedDivisions.has(scope.row.id) ? 'mdi-chevron-down' : 'mdi-chevron-right'",
								title="Подразделения",
								:aria-expanded="view.expandedDivisions.has(scope.row.id)",
								@click="toggle(view.expandedDivisions, scope.row.id)"
							)
							YuzdoCellValue(:value="scope.row.name")
						q-badge(v-if="scope.row.missing", outline color="negative") Проверьте
					q-td.yuzdo-partner-gap.q-td--no-hover.q-px-none(key="mapping", :props="scope")
						q-icon(name="mdi-arrow-right-thick", color="primary", size="16px", aria-hidden="true")
					q-td(key="docsvision", :props="scope")
						YuzdoDirectoryCell(
							:model-value="scope.row.matchId",
							:options="partnersInDocsvision",
							prompt="Выбрать контрагента",
							:read-only="locked || scope.row.missing",
							@update:model-value="setMatch(scope.row, scope.row, $event)"
						)
						q-badge(v-if="heldPartnerId === scope.row.id", outline color="positive") Сопоставлено
						.yuzdo-save-error.text-caption.text-negative(v-if="cellFailed(scope.row, 'matchId')", role="status")
							| Не удалось сохранить. {{ failedCell?.error }}
					q-td(key="mailbox", :props="scope")
						.row.items-center.no-wrap
							q-btn(
								flat round dense size="sm",
								:icon="view.expandedSenders.has(scope.row.id) ? 'mdi-chevron-down' : 'mdi-chevron-right'",
								title="Ящики отправителя",
								:aria-expanded="view.expandedSenders.has(scope.row.id)",
								@click="toggle(view.expandedSenders, scope.row.id)"
							)
							YuzdoCellValue(:value="scope.row.mailbox.name")
					q-td.yuzdo-mailbox-id(key="id", :props="scope")
						YuzdoCellValue(:value="scope.row.mailbox.id", truncate="middle")
					q-td(key="default", :props="scope")
						q-checkbox(
							dense, :model-value="Boolean(scope.row.matchId && scope.row.defaultReceiver)",
							:disable="locked || scope.row.missing || !scope.row.matchId",
							:title="scope.row.matchId ? `Ящик по умолчанию для ${scope.row.name}` : 'Сначала сопоставьте контрагента'",
							@update:model-value="setDefaultReceiver(scope.row, $event === true)"
						)
						.yuzdo-save-error.text-caption.text-negative(v-if="cellFailed(scope.row, 'defaultReceiver')", role="status")
							| Не удалось сохранить. {{ failedCell?.error }}
				template(v-if="view.expandedDivisions.has(scope.row.id)")
					q-tr.yuzdo-partner-details(
						v-for="division in scope.row.divisions",
						:key="`${scope.row.id}-${division.id}`",
						:props="scope"
					)
						q-td(key="inn", :props="scope")
							YuzdoCellValue(:value="division.inn")
						q-td(key="kpp", :props="scope")
							YuzdoCellValue(:value="division.kpp")
						q-td(key="operator", :props="scope")
							div(:style="{ paddingLeft: `${1.25 + 0.75 * division.depth}rem` }")
								YuzdoCellValue(:value="division.name")
						q-td.yuzdo-partner-gap.q-td--no-hover.q-px-none(key="mapping", :props="scope")
							q-icon(name="mdi-arrow-right-thick", color="primary", size="16px", aria-hidden="true")
						q-td(key="docsvision", :props="scope")
							YuzdoDirectoryCell(
								:model-value="division.matchId",
								:options="partnerDivisionsInDocsvision",
								prompt="Выбрать подразделение",
								:read-only="locked || scope.row.missing",
								@update:model-value="setMatch(scope.row, division, $event)"
							)
							.yuzdo-save-error.text-caption.text-negative(v-if="cellFailed(division, 'matchId')", role="status")
								| Не удалось сохранить. {{ failedCell?.error }}
						q-td(key="mailbox", :props="scope")
						q-td(key="id", :props="scope")
						q-td(key="default", :props="scope")
				template(v-if="view.expandedSenders.has(scope.row.id)")
					q-tr.yuzdo-partner-details(:key="`${scope.row.id}-senders`", :props="scope")
						q-td(:colspan="columns.length")
							.text-subtitle2.q-mb-xs Доступные ящики отправителя
							p.q-ma-none(v-if="!scope.row.mailbox.senderIds.length")
								| Для этого получателя нет доступных ящиков отправителя.
							.row.items-center.q-gutter-x-sm(v-else-if="!ownDirectory.data.syncedAt")
								span Загрузите свои организации, чтобы увидеть связанные ящики.
								q-btn(
									flat dense no-caps color="primary", label="Организации и ящики",
									@click="emit('organizations')"
								)
							p.q-ma-none(v-else-if="!senderBoxes(scope.row).length")
								| Среди загруженных ящиков нет доступных для этого получателя.
					q-tr.yuzdo-partner-details(
						v-for="sender in senderBoxes(scope.row)",
						:key="`${scope.row.id}-sender-${sender.id}`",
						:props="scope"
					)
						q-td(key="inn", :props="scope")
						q-td(key="kpp", :props="scope")
						q-td(key="operator", :props="scope")
							YuzdoCellValue(:value="sender.name")
						q-td.yuzdo-partner-gap.q-td--no-hover.q-px-none(key="mapping", :props="scope")
						q-td(key="docsvision", :props="scope")
						q-td(key="mailbox", :props="scope")
							YuzdoCellValue(:value="sender.mailbox.name")
						q-td.yuzdo-mailbox-id(key="id", :props="scope")
							YuzdoCellValue(:value="sender.mailbox.id", truncate="middle")
						q-td(key="default", :props="scope")

	q-dialog(
		v-model="dialogOpen",
		:persistent="directoryState.loading",
		backdrop-filter="blur(4px) saturate(150%)"
	)
		q-card.yuzdo-partner-dialog
			q-btn.close(
				round color="negative" icon="mdi-close" title="Закрыть",
				:disable="directoryState.loading", v-close-popup
			)
			q-form(@submit="applyDialog")
				q-card-section
					.text-h6 {{ dialog === 'single' ? 'Загрузить контрагента' : 'Обновить список контрагентов?' }}
				q-card-section.q-pt-none(v-if="dialog === 'single'")
					q-select(
						v-model="singleSelection",
						:options="singleOptions",
						option-label="label",
						use-input outlined dense,
						label="Контрагент в Docsvision",
						:disable="directoryState.loading",
						@filter="filterSingleOptions"
					)
						template(#option="scope")
							q-item(v-bind="scope.itemProps")
								q-item-section
									q-item-label {{ scope.opt.label }}
									q-item-label(caption) {{ scope.opt.details }}
						template(#no-option)
							q-item
								q-item-section.text-grey-7 Контрагенты не найдены
					.row.q-col-gutter-md.q-mt-sm(v-if="singleSelection")
						.col
							.text-caption ИНН
							div {{ singleSelection.inn }}
						.col
							.text-caption КПП
							div {{ singleSelection.kpp }}
					q-banner.bg-red-1.q-mt-sm(v-if="singleError", dense) {{ singleError }}
				q-card-section.q-pt-none(v-else)
					| Список будет заново загружен по сохранённым параметрам подключения.
				q-card-actions(align="right")
					q-btn(
						flat no-caps color="primary" label="Отмена",
						:disable="directoryState.loading", v-close-popup
					)
					q-btn(
						unelevated no-caps color="primary" type="submit",
						:label="dialog === 'single' ? 'Загрузить' : 'Обновить список'",
						:loading="directoryState.loading",
						:disable="readOnly || (dialog === 'single' && !singleSelection)"
					)
</template>

<style scoped lang="scss">
.yuzdo-save-error {
	white-space: normal;
}

.yuzdo-partners-empty {
	display: grid;
	place-content: center;
	justify-items: center;
	min-height: 12rem;
	padding: 1rem;
	text-align: center;
}

.yuzdo-partners-search {
	flex: 1 1 22rem;
	max-width: 32rem;
}

.yuzdo-partner-table {
	--yuzdo-cell-background: #fff;
	background: transparent;

	&.q-dark {
		--yuzdo-cell-background: var(--q-dark);
	}
}

.yuzdo-partner-table :deep(table) {
	table-layout: auto;
	min-width: 71rem;
}

.yuzdo-partner-table :deep(th),
.yuzdo-partner-table :deep(td) {
	padding: 0.4rem 0.5rem;
}

.yuzdo-partner-table :deep(th) {
	white-space: normal;
	font-weight: 600;
}

.yuzdo-partner-table :deep(.yuzdo-tax-column) {
	box-sizing: content-box;
	width: 100px;
}

.yuzdo-partner-table :deep(.yuzdo-kpp-column) {
	width: 95px;
}

.yuzdo-mailbox-id :deep(.yuzdo-cell-value) {
	contain: inline-size;
}

.yuzdo-partner-table :deep(:is(th, td):not(.yuzdo-partner-gap)) {
	background-color: var(--yuzdo-cell-background);
}

.yuzdo-partner-table :deep(.yuzdo-partner-gap) {
	background-color: transparent;
}

.yuzdo-partner-details {
	--yuzdo-cell-background: var(--bgLight, #edf0f8);
}

.yuzdo-partner-dialog {
	width: min(30rem, calc(100vw - 5rem));
}
</style>
