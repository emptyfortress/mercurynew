import { defineStore } from 'pinia'
import { reactive } from 'vue'

const diadocAssembly = 'DocsVision.Edi.Runtime.Diadoc'
const backOfficeAssembly = 'DocsVision.Edi.Runtime.BackOffice'
const customAssembly = 'Contoso.Edi.Services'

function component(label: string, assembly: string, version: string) {
	const fullName = `${assembly}.${label}`
	return {
		id: fullName,
		label,
		menuLabel: fullName,
		details: `${assembly} · ${version}`,
		assembly,
	}
}

function service(id: string, label: string, className: string, assembly = diadocAssembly) {
	const standard = component(className, assembly, '6.1.0')
	const custom = component(`Custom${className}`, customAssembly, '1.0.0')
	return { id, label, defaultId: standard.id, components: [standard, custom] }
}

export const diadocServices = [
	service('messages', 'Обмен сообщениями', 'MessagesService'),
	service('import', 'Импорт организаций и контрагентов', 'ImportService'),
	service('signature', 'Работа с подписями', 'SignatureService', backOfficeAssembly),
	service('loader', 'Загрузка документов', 'LoaderService'),
	service('invitation', 'Приглашения к обмену', 'InvitationService'),
	service('power-of-attorney', 'Работа с МЧД', 'PowerOfAttorneyService'),
]

type ServiceAssignments = Record<string, string | null>

export const useYuzdoServices = defineStore('yuzdoServices', () => {
	const assignmentsByConnection = reactive<Record<string, ServiceAssignments>>({})

	function getAssignments(connectionId: string) {
		assignmentsByConnection[connectionId] ??= Object.fromEntries(
			diadocServices.map(({ id, defaultId }) => [id, defaultId])
		)
		return assignmentsByConnection[connectionId]
	}

	function removeAssignments(connectionId: string) {
		delete assignmentsByConnection[connectionId]
	}

	return { assignmentsByConnection, getAssignments, removeAssignments }
})
