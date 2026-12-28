import { defineStore } from 'pinia'
import { ref } from 'vue'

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
	id: number
	settings: DiadocSettings
}

export const useYuzdoConnections = defineStore('yuzdoConnections', () => {
	const connections = ref<DiadocConnection[]>([])

	function add(settings: DiadocSettings) {
		const id = (connections.value.at(-1)?.id ?? 0) + 1
		connections.value.push({ id, settings })
		return id
	}

	return { connections, add }
})
