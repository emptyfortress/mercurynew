import { defaultWindow, StorageSerializers, useLocalStorage } from '@vueuse/core'
import { uid } from 'quasar'
import { computed, effectScope, reactive } from 'vue'

export function writeYuzdoSettings(key: string, value: unknown) {
	try {
		defaultWindow?.localStorage.setItem(key, JSON.stringify(value))
		return ''
	} catch (error) {
		if (error instanceof DOMException && error.name === 'QuotaExceededError') {
			return 'В хранилище браузера закончилось место.'
		}
		return 'Хранилище браузера недоступно.'
	}
}

export function demoBoxId(guid = uid()) {
	return `${guid.replaceAll('-', '').toLowerCase()}@diadoc.ru`
}

export function migrateDemoMailboxIds<Row extends { mailbox: { id: string } }>(rows: Row[]): Row[] {
	const guidPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
	let changed = false
	const migrated = rows.map((row) => {
		const id = row.mailbox.id
		const isGuid = guidPattern.test(id)
		if (!isGuid && !(id.startsWith('demo-') && id.endsWith('@diadoc.ru'))) return row

		changed = true
		return { ...row, mailbox: { ...row.mailbox, id: demoBoxId(isGuid ? id : undefined) } }
	})
	return changed ? migrated : rows
}

export function createYuzdoDirectoryStorage<Directory>(
	prefix: string,
	empty: Directory,
	migrate?: (directory: Directory) => Directory
) {
	const storageScope = effectScope()
	const keyFor = (connectionId: string) => `${prefix}:${connectionId}`

	function createEntry(connectionId: string) {
		const scope = effectScope()
		const saved = scope.run(() => useLocalStorage<Directory | null>(
			keyFor(connectionId),
			null,
			{ serializer: StorageSerializers.object, writeDefaults: false, deep: false }
		))!
		let saveError = ''
		if (migrate && saved.value) {
			const migrated = migrate(saved.value)
			if (migrated !== saved.value) {
				saveError = writeYuzdoSettings(keyFor(connectionId), migrated)
				saved.value = migrated
			}
		}
		const state = reactive({
			data: computed(() => saved.value ?? empty),
			loading: false,
			accessError: false,
			saveError,
		})
		return { saved, state, scope }
	}

	type Entry = ReturnType<typeof createEntry>
	const entries = new Map<string, Entry>()

	function entryFor(connectionId: string) {
		const existing = entries.get(connectionId)
		if (existing) return existing

		const entry = storageScope.run(() => createEntry(connectionId))!
		entries.set(connectionId, entry)
		return entry
	}

	function isCurrent(connectionId: string, entry: Entry) {
		return entries.get(connectionId) === entry
	}

	function saveDirectory(connectionId: string, directory: Directory) {
		const { saved, state } = entryFor(connectionId)
		state.saveError = writeYuzdoSettings(keyFor(connectionId), directory)
		if (state.saveError) return false
		saved.value = directory
		return true
	}

	function saveChange(connectionId: string, change: () => void, revert: () => void) {
		const directory = entries.get(connectionId)?.saved.value
		if (!directory) return 'Справочник недоступен.'
		change()
		const error = writeYuzdoSettings(keyFor(connectionId), directory)
		if (error) revert()
		return error
	}

	function removeDirectory(connectionId: string) {
		const entry = entries.get(connectionId)
		entries.delete(connectionId)
		if (entry) {
			entry.scope.stop()
			entry.saved.value = null
		}
		try {
			defaultWindow?.localStorage.removeItem(keyFor(connectionId))
		} catch (error) {
			console.error(error)
		}
	}

	return { entryFor, isCurrent, removeDirectory, saveDirectory, saveChange }
}
