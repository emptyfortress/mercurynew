import { defaultWindow, toRefs, useLocalStorage } from '@vueuse/core'
import { defineStore } from 'pinia'
import { effectScope, reactive } from 'vue'
import { createYuzdoDirectoryStorage, demoBoxId, migrateDemoMailboxIds } from './yuzdoDirectoryStorage'
import type { YuzdoDirectoryOption } from './yuzdoOrganizations'

interface TaxDetails {
	inn: string
	kpp: string
}

export type PartnerCatalogEntry = YuzdoDirectoryOption & TaxDetails

interface PartnerRow extends TaxDetails {
	id: string
	name: string
	matchId: string | null
}

interface PartnerDivision extends PartnerRow {
	depth: number
}

export interface YuzdoPartner extends PartnerRow {
	divisions: PartnerDivision[]
	mailbox: { id: string; name: string; senderIds: string[] }
	defaultReceiver: boolean
	missing: boolean
}

export type PartnerLoadResult = 'sample' | 'empty' | 'access-error'

interface PartnerDirectory {
	partners: YuzdoPartner[]
	syncedAt: number | null
	syncedLogin: string
	loadedAll: boolean
	summary: string
}

const emptyDirectory: PartnerDirectory = {
	partners: [],
	syncedAt: null,
	syncedLogin: '',
	loadedAll: false,
	summary: '',
}

const namePrefixes = [
	'Альта', 'Волга', 'Горизонт', 'Каскад', 'Лидер', 'Маяк', 'Полюс', 'Ритм', 'Сфера', 'Тандем',
]
const nameSuffixes = [
	'Логистика', 'Комплект', 'Поставка', 'Строй', 'Технологии',
	'Пром', 'Трейд', 'Проект', 'Ресурс', 'Сервис',
]
const exampleNames = ['ООО «Ромашка»', 'АО «Вектор Трейд»', 'АО «Вектор Трейд», филиал']

function catalogEntry(id: string, label: string, inn: string, kpp: string): PartnerCatalogEntry {
	return { id, label, inn, kpp, details: `${inn} / ${kpp}` }
}

const bulkCatalog = namePrefixes.flatMap((prefix, group) =>
	nameSuffixes.map((suffix, index) => {
		const number = group * nameSuffixes.length + index + 1
		return catalogEntry(
			`partner-${number}`,
			exampleNames[number - 1] ?? `ООО «${prefix} ${suffix}»`,
			String(7705000000 + (number === 3 ? 2 : number)),
			number === 3 ? '780543001' : '770501001'
		)
	})
)
const additionalPartner = catalogEntry('meridian', 'ООО «Меридиан Поставка»', '7705000101', '770501001')
export const partnersInDocsvision = [...bulkCatalog, additionalPartner]
const divisionCatalog = partnersInDocsvision.filter((_, index) => index % 8 === 0)
	.flatMap(({ id, label, inn }) => [
		catalogEntry(`${id}-office`, `${label} · Канцелярия`, inn, '770545001'),
		catalogEntry(`${id}-archive`, `${label} · Архив`, inn, '770545002'),
	])
export const partnerDivisionsInDocsvision: YuzdoDirectoryOption[] = divisionCatalog
export const partnerLabelsById = new Map(
	[...partnersInDocsvision, ...divisionCatalog].map(({ id, label }) => [id, label])
)

const senderLinks = [
	['north', 'vector'],
	['north-branch'],
	['granite', 'north'],
	[],
	['vector', 'granite'],
]

function demoPartner(
	entry: PartnerCatalogEntry,
	index: number,
	refreshed: boolean,
	mailboxId = demoBoxId()
): YuzdoPartner {
	const { id, inn } = entry
	const divisions = divisionCatalog.filter((division) => division.id.startsWith(`${id}-`))
	const kpp = index % 7 === 6 ? '770501002' : entry.kpp
	return {
		id,
		name: refreshed && index === 4 ? 'ООО «Альта Технологии и сервис»' : entry.label,
		inn,
		kpp,
		matchId: id === 'partner-3' ? 'partner-2' : kpp === entry.kpp ? id : null,
		mailbox: {
			id: mailboxId,
			name: `Ящик ${entry.label}`,
			senderIds: senderLinks[index % senderLinks.length],
		},
		divisions: divisions.map((division, depth) => ({
			id: division.id,
			name: depth === 0 ? 'Канцелярия' : 'Архив канцелярии',
			inn,
			kpp: index === 0 && depth === 1 ? '770545003' : division.kpp,
			matchId: index === 0 && depth === 1 ? null : division.id,
			depth,
		})),
		defaultReceiver: false,
		missing: false,
	}
}

export function partnerUnmatched(partner: YuzdoPartner) {
	return partner.matchId === null || partner.divisions.some(({ matchId }) => matchId === null)
}

export function partnerSearchText(...values: (string | null | undefined)[]) {
	return values.filter(Boolean).join(' ').toLocaleLowerCase('ru').replace(/ё/g, 'е')
}

function mergePartner(next: YuzdoPartner, previous?: YuzdoPartner): YuzdoPartner {
	if (!previous) return next

	return {
		...next,
		matchId: previous.matchId,
		defaultReceiver: previous.matchId !== null && previous.defaultReceiver,
		divisions: next.divisions.map((division) => {
			const match = previous.divisions.find(({ id }) => id === division.id)
			return match ? { ...division, matchId: match.matchId } : division
		}),
	}
}

function filterKey(connectionId: string) {
	return `yuzdo-partner-filters:${connectionId}`
}

function newDirectoryView(connectionId: string) {
	const filters = useLocalStorage(
		filterKey(connectionId),
		{ initials: ['А'], onlyUnmatched: false },
		{ writeDefaults: false, mergeDefaults: true, flush: 'sync' }
	)
	return reactive({
		...toRefs(filters),
		query: '',
		pagination: { page: 1, rowsPerPage: 20 },
		expandedDivisions: new Set<string>(),
		expandedSenders: new Set<string>(),
	})
}

export const useYuzdoPartners = defineStore('yuzdoPartners', () => {
	const storage = createYuzdoDirectoryStorage('yuzdo-partners', emptyDirectory, (directory) => {
		const partners = migrateDemoMailboxIds(directory.partners)
		return partners === directory.partners ? directory : { ...directory, partners }
	})
	const viewScope = effectScope()
	const views = new Map<string, {
		view: ReturnType<typeof newDirectoryView>
		scope: ReturnType<typeof effectScope>
	}>()

	function directoryFor(connectionId: string) {
		return storage.entryFor(connectionId).state
	}

	function viewFor(connectionId: string) {
		const existing = views.get(connectionId)
		if (existing) return existing.view

		const scope = viewScope.run(() => effectScope())!
		const view = scope.run(() => newDirectoryView(connectionId))!
		views.set(connectionId, { view, scope })
		return view
	}

	async function load(connectionId: string, login: string, result: PartnerLoadResult) {
		const entry = storage.entryFor(connectionId)
		const { state } = entry
		if (state.loading) return

		state.loading = true
		state.accessError = false
		state.saveError = ''
		await new Promise((resolve) => setTimeout(resolve, 600))
		state.loading = false
		if (!storage.isCurrent(connectionId, entry)) return
		if (result === 'access-error') {
			state.accessError = true
			return
		}

		const directory = state.data
		const previousById = new Map(directory.partners.map((part) => [part.id, part]))
		const catalog = previousById.has(additionalPartner.id)
			? [...bulkCatalog, additionalPartner]
			: bulkCatalog
		const incoming = result === 'empty'
			? []
			: catalog.map((entry, index) =>
				demoPartner(entry, index, directory.loadedAll, previousById.get(entry.id)?.mailbox.id)
			)

		let added = 0
		let changed = 0
		const partners = incoming.map((part) => {
			const previous = previousById.get(part.id)
			previousById.delete(part.id)
			if (!previous) added++
			else if (part.name !== previous.name || previous.missing) changed++
			return mergePartner(part, previous)
		})
		for (const previous of previousById.values()) {
			if (!previous.missing) changed++
			partners.push({ ...previous, missing: true })
		}
		const summary = result === 'empty'
			? 'Оператор вернул пустой список'
			: added || changed ? `Добавлено: ${added} · Изменено: ${changed}` : 'Изменений нет'
		const saved = storage.saveDirectory(connectionId, {
			partners, syncedAt: Date.now(), syncedLogin: login, loadedAll: true, summary,
		})
		if (saved && result === 'sample') {
			const view = viewFor(connectionId)
			view.query = ''
			view.initials = ['А']
			view.onlyUnmatched = false
			view.pagination.page = 1
		}
	}

	async function loadOne(connectionId: string, login: string, selection: PartnerCatalogEntry) {
		const entry = storage.entryFor(connectionId)
		const { state } = entry
		if (state.loading) return

		state.loading = true
		state.saveError = ''
		await new Promise((resolve) => setTimeout(resolve, 450))
		state.loading = false
		if (!storage.isCurrent(connectionId, entry)) return

		const directory = state.data
		const index = partnersInDocsvision.findIndex(({ id }) => id === selection.id)
		const candidate = partnersInDocsvision[index]
		if (!candidate) return null
		const partners = [...directory.partners]
		const existingIndex = partners.findIndex(({ id }) => id === candidate.id)
		const previous = partners[existingIndex]
		const next = demoPartner(candidate, index, directory.loadedAll, previous?.mailbox.id)
		if (next.inn !== selection.inn || next.kpp !== selection.kpp) return null

		const partner = mergePartner(next, previous)
		partner.matchId = selection.id
		if (partners.some((record) =>
			record.id !== partner.id && record.matchId === selection.id && record.defaultReceiver
		)) {
			partner.defaultReceiver = false
		}
		if (existingIndex < 0) partners.push(partner)
		else partners[existingIndex] = partner
		state.accessError = false
		const saved = storage.saveDirectory(connectionId, {
			...directory,
			partners,
			syncedLogin: directory.syncedAt === null ? login : directory.syncedLogin,
			syncedAt: Date.now(),
			summary: existingIndex < 0 ? 'Добавлен 1 контрагент' : 'Обновлён 1 контрагент',
		})
		if (saved) return partner
	}

	function removeDirectory(connectionId: string) {
		storage.removeDirectory(connectionId)
		views.get(connectionId)?.scope.stop()
		views.delete(connectionId)
		try {
			defaultWindow?.localStorage.removeItem(filterKey(connectionId))
		} catch (error) {
			console.error(error)
		}
	}

	return { directoryFor, viewFor, load, loadOne, removeDirectory, saveChange: storage.saveChange }
})
