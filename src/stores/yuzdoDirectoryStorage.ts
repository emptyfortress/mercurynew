import { defaultWindow, StorageSerializers, useLocalStorage } from '@vueuse/core'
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

export function createYuzdoDirectoryStorage<Directory>(prefix: string, empty: Directory) {
	const storageScope = effectScope()
	const keyFor = (connectionId: string) => `${prefix}:${connectionId}`

	function createEntry(connectionId: string) {
		const scope = effectScope()
		const saved = scope.run(() => useLocalStorage<Directory | null>(
			keyFor(connectionId),
			null,
			{ serializer: StorageSerializers.object, writeDefaults: false, deep: false }
		))!
		const state = reactive({
			data: computed(() => saved.value ?? empty),
			loading: false,
			accessError: false,
			saveError: '',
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
