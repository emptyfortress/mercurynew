import { useLocalStorage } from '@vueuse/core'
import { defineStore } from 'pinia'
import { uid } from 'quasar'
import { ref, watch } from 'vue'
import { writeYuzdoSettings } from './yuzdoDirectoryStorage'
import { useYuzdoOrganizations } from './yuzdoOrganizations'
import { useYuzdoPartners } from './yuzdoPartners'
import { useYuzdoRules } from './yuzdoRules'
import { useYuzdoServices } from './yuzdoServices'

export const emptyDiadocSettings = {
	name: '',
	apiKey: '',
	login: '',
	password: '',
	apiUrl: '',
	certificateThumbprint: '',
	proxyAddress: '',
	proxyLogin: '',
	proxyPassword: '',
}

export type DiadocSettings = typeof emptyDiadocSettings

interface DiadocConnection {
	id: string
	settings: DiadocSettings
}

export const useYuzdoConnections = defineStore('yuzdoConnections', () => {
	const key = 'yuzdo-connections'
	const connections = useLocalStorage<DiadocConnection[]>(key, [], {
		writeDefaults: false,
		deep: false,
	})
	const saveError = ref('')
	const organizations = useYuzdoOrganizations()
	const partners = useYuzdoPartners()
	const rules = useYuzdoRules()
	const services = useYuzdoServices()

	watch(
		() => connections.value.map(({ id }) => id),
		(ids, previousIds) => {
			for (const id of previousIds) {
				if (ids.includes(id)) continue
				organizations.removeDirectory(id)
				partners.removeDirectory(id)
				rules.removeSettings(id)
				services.removeAssignments(id)
			}
		}
	)

	function save(next: DiadocConnection[]) {
		saveError.value = writeYuzdoSettings(key, next)
		if (saveError.value) return false
		connections.value = next
		return true
	}

	function add(settings: DiadocSettings) {
		const id = uid()
		if (save([...connections.value, { id, settings }])) return id
	}

	function update(id: string, settings: DiadocSettings) {
		return save(connections.value.map((connection) =>
			connection.id === id ? { id, settings } : connection
		))
	}

	function remove(id: string) {
		return save(connections.value.filter((connection) => connection.id !== id))
	}

	return { connections, saveError, add, update, remove }
})
