import { StorageSerializers, useLocalStorage } from '@vueuse/core'
import { defineStore } from 'pinia'
import { computed, effectScope, nextTick, reactive } from 'vue'

export interface YuzdoDirectoryOption {
	id: string
	label: string
	details?: string
}

interface TaxDetails {
	inn: string
	kpp: string
}

const employeeDirectory = [
	{ id: 'north', label: 'ООО «Северный контур»', inn: '7704123456', kpp: '770401001' },
	{
		id: 'north-finance', label: 'Северный контур · Бухгалтерия',
		parent: 'north', inn: '7704123456', kpp: '770445001',
	},
	{
		id: 'north-archive', label: 'Северный контур · Архив',
		parent: 'north', inn: '7704123456', kpp: '770445004',
	},
	{
		id: 'north-sales', label: 'Северный контур · Отдел продаж',
		parent: 'north', inn: '7704123456', kpp: '770445003',
	},
	{ id: 'vector', label: 'ООО «Вектор»', inn: '7812123456', kpp: '781201001' },
	{
		id: 'vector-office', label: 'Вектор · Канцелярия',
		parent: 'vector', inn: '7812123456', kpp: '781245001',
	},
	{
		id: 'vector-branch', label: 'Вектор · Филиал',
		parent: 'vector', inn: '7812123456', kpp: '781245004',
	},
	{ id: 'granite', label: 'ООО «Гранит»', inn: '5406123456', kpp: '540601001' },
	{
		id: 'granite-office', label: 'Гранит · Канцелярия',
		parent: 'granite', inn: '5406123456', kpp: '540645001',
	},
	{ id: 'horizon', label: 'ООО «Горизонт»', inn: '6671123456', kpp: '667101001' },
]

export const organizationsInDocsvision: YuzdoDirectoryOption[] = employeeDirectory
	.filter(({ parent }) => !parent)
	.map(({ id, label, inn, kpp }) => ({ id, label, details: `${inn} / ${kpp}` }))

export const divisionsInDocsvision: YuzdoDirectoryOption[] = employeeDirectory
	.filter(({ parent }) => parent)
	.map(({ id, label, inn, kpp }) => ({ id, label, details: `${inn} / ${kpp}` }))

export const recipientGroups: YuzdoDirectoryOption[] = [
	{ id: 'accountants', label: 'Бухгалтерия' },
	{ id: 'office', label: 'Канцелярия' },
	{ id: 'edi', label: 'Ответственные за ЭДО' },
	{ id: 'archive', label: 'Архив' },
]

export interface OrganizationMapping {
	matchId: string | null
	groupId: string | null
}

interface DirectoryRow extends OrganizationMapping, TaxDetails {
	id: string
	name: string
	missing: boolean
}

interface Division extends DirectoryRow {
	depth: number
}

export interface YuzdoOrganization extends DirectoryRow {
	divisions: Division[]
	mailbox: YuzdoMailbox
	defaultSender: boolean
}

export type MailboxReceiving = { period: 'all' | 'new' } | { period: 'since'; date: string }

export interface YuzdoMailbox {
	id: string
	name: string
	receiving: MailboxReceiving | null
}

export type OrganizationLoadResult = 'sample' | 'empty' | 'access-error'

interface OrganizationDirectory {
	organizations: YuzdoOrganization[]
	syncedAt: number | null
	syncedLogin: string
	summary: string
}

const emptyDirectory: OrganizationDirectory = {
	organizations: [],
	syncedAt: null,
	syncedLogin: '',
	summary: '',
}

function createDirectoryEntry(connectionId: string) {
	const scope = effectScope()
	const saved = scope.run(() => useLocalStorage<OrganizationDirectory | null>(
		`yuzdo-organizations:${connectionId}`,
		null,
		{ serializer: StorageSerializers.object, writeDefaults: false }
	))!
	const state = reactive({
		data: computed(() => saved.value ?? emptyDirectory),
		loading: false,
		accessError: false,
	})
	return { saved, state, scope }
}

function demoOrganizations(connectionId: string, refreshed: boolean) {
	function mailbox(id: string, name: string): YuzdoMailbox {
		return { id: `demo-${connectionId}-${id}@diadoc.ru`, name, receiving: null }
	}

	function row(id: string, name: string, inn: string, kpp: string): DirectoryRow {
		const match = employeeDirectory.find((entry) => entry.inn === inn && entry.kpp === kpp)
		return { id, name, inn, kpp, matchId: match?.id ?? null, groupId: null, missing: false }
	}

	const organizations: YuzdoOrganization[] = [
		{
			...row('north', 'ООО «Северный контур»', '7704123456', '770401001'),
			mailbox: mailbox('north', 'Ящик «Северного контура»'),
			defaultSender: false,
			divisions: [
				{ ...row('finance', 'Бухгалтерия', '7704123456', '770445001'), depth: 0 },
				{ ...row('archive', 'Архив бухгалтерии', '7704123456', '770445002'), depth: 1 },
				{ ...row('sales', 'Отдел продаж', '7704123456', '770445003'), depth: 0 },
			],
		},
		{
			...row('north-branch', 'ООО «Северный контур», филиал', '7704123456', '780143001'),
			matchId: 'north',
			mailbox: mailbox('north-branch', 'Ящик филиала «Северного контура»'),
			defaultSender: false,
			divisions: [],
		},
		{
			...row('vector', refreshed ? 'ООО «Вектор ЭДО»' : 'ООО «Вектор»', '7812123456', '781201001'),
			mailbox: mailbox('vector', 'Ящик «Вектора»'),
			defaultSender: false,
			divisions: [
				{ ...row('office', 'Канцелярия', '7812123456', '781245001'), depth: 0 },
				{ ...row('branch', 'Филиал', '7812123456', '781245004'), depth: 0 },
			],
		},
		{
			...row('granite', 'ООО «Гранит»', '5406123456', '540601002'),
			mailbox: mailbox('granite', 'Ящик «Гранита»'),
			defaultSender: false,
			divisions: [
				{ ...row('office', 'Канцелярия', '5406123456', '540645001'), depth: 0 },
			],
		},
	]
	if (refreshed) {
		organizations.push({
			...row('horizon', 'ООО «Горизонт»', '6671123456', '667101001'),
			mailbox: mailbox('horizon', 'Ящик «Горизонта»'),
			defaultSender: false,
			divisions: [],
		})
	}
	return organizations
}

function mergeRows<T extends DirectoryRow>(
	current: T[],
	incoming: T[],
	keepSettings: (next: T, previous: T) => T
) {
	return [
		...incoming.map((next) => {
			const previous = current.find(({ id }) => id === next.id)
			return previous
				? keepSettings({ ...next, matchId: previous.matchId, groupId: previous.groupId }, previous)
				: next
		}),
		...current.filter((row) => !incoming.some(({ id }) => id === row.id))
			.map((row) => ({ ...row, missing: true })),
	]
}

export const useYuzdoOrganizations = defineStore('yuzdoOrganizations', () => {
	const storageScope = effectScope()
	const entries = new Map<string, ReturnType<typeof createDirectoryEntry>>()

	function entryFor(connectionId: string) {
		const existing = entries.get(connectionId)
		if (existing) return existing

		const entry = storageScope.run(() => createDirectoryEntry(connectionId))!
		entries.set(connectionId, entry)
		return entry
	}

	function directoryFor(connectionId: string) {
		return entryFor(connectionId).state
	}

	async function load(connectionId: string, login: string, result: OrganizationLoadResult) {
		const entry = entryFor(connectionId)
		const { saved, state } = entry
		if (state.loading) return

		state.loading = true
		state.accessError = false
		await new Promise((resolve) => setTimeout(resolve, 600))
		state.loading = false
		if (entries.get(connectionId) !== entry) return

		if (result === 'access-error') {
			state.accessError = true
			return
		}

		const previous = state.data.organizations
		const incoming = result === 'empty' ? [] : demoOrganizations(connectionId, previous.length > 0)
		const organizations = mergeRows(previous, incoming, (next, old) => {
			const sameMailbox = next.mailbox.id === old.mailbox.id
			return {
				...next,
				mailbox: sameMailbox ? { ...next.mailbox, receiving: old.mailbox.receiving } : next.mailbox,
				defaultSender: sameMailbox && old.defaultSender,
				divisions: mergeRows(old.divisions, next.divisions, (division) => division),
			}
		})
		const added = organizations.filter((row) => !previous.some(({ id }) => id === row.id))
		const changed = organizations.filter((row) => previous.some((old) =>
			old.id === row.id && (old.name !== row.name || old.missing !== row.missing)
		))

		const summary = result === 'empty'
			? 'Оператор вернул пустой список'
			: added.length || changed.length
				? `Добавлено: ${added.length} · Изменено: ${changed.length}`
				: 'Изменений нет'
		saved.value = { organizations, summary, syncedAt: Date.now(), syncedLogin: login }
	}

	function removeDirectory(connectionId: string) {
		const entry = entryFor(connectionId)
		entry.saved.value = null
		entries.delete(connectionId)
		void nextTick(() => entry.scope.stop())
	}

	return { directoryFor, load, removeDirectory }
})
