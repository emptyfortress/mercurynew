import { useLocalStorage } from '@vueuse/core'
import { defineStore } from 'pinia'
import { uid } from 'quasar'
import { watch } from 'vue'
import { useYuzdoOrganizations } from './yuzdoOrganizations'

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
	const connections = useLocalStorage<DiadocConnection[]>('yuzdo-connections', [])
	const organizations = useYuzdoOrganizations()

	watch(
		() => connections.value.map(({ id }) => id),
		(ids, previousIds) => {
			for (const id of previousIds) {
				if (!ids.includes(id)) organizations.removeDirectory(id)
			}
		}
	)

	function add(settings: DiadocSettings) {
		const id = uid()
		connections.value.push({ id, settings })
		return id
	}

	function remove(id: string) {
		connections.value = connections.value.filter((connection) => connection.id !== id)
	}

	return { connections, add, remove }
})
