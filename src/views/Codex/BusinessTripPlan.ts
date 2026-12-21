import { ROLES, createPlan, getStages, type Role, type Stage } from '@/views/Assistent3/TripModel'

export interface ProcessParticipant {
	id: string
	name: string
	description: string
	roleRule?: string
}

export const BUSINESS_TRIP_PLAN = {
	...createPlan(),
	routeDescription: [
		'Сотрудник заполняет и отправляет заявку руководителю.',
		'Руководитель согласует заявку или возвращает её с комментарием.',
		'При возврате сотрудник исправляет заявку и отправляет её тому же руководителю.',
		'После поездки бухгалтер подтверждает фактические расходы, и заявка завершается.',
	],
	fieldDescription: 'При подаче обязательны место, дата выезда и цель поездки. При доработке сотрудник заполняет плановую стоимость, а при проверке бухгалтер указывает фактические расходы.',
	implementationSummary: 'Карточка заявки хранит данные поездки. Маршрут назначает задания, а формы показывают данные карточки с учётом этапа и роли.',
	implementationSteps: [
		'Создать карточку заявки с полями поездки и расходов.',
		'Настроить маршрут с согласованием, возвратом и повторной отправкой.',
		'Настроить назначение заданий руководителю и бухгалтеру подразделения.',
		'Подготовить формы по этапам и задать обязательность и доступность полей.',
		'Проверить прямой маршрут и возврат на доработку до завершения заявки.',
	],
}
BUSINESS_TRIP_PLAN.goal = 'Подавать и согласовывать заявки на командировки и проверять расходы после поездки.'
BUSINESS_TRIP_PLAN.expenses = true
BUSINESS_TRIP_PLAN.stages.revise.access.cost = 'write'

export const BUSINESS_TRIP_ROLES: Partial<Record<Role, string>> = {
	author: 'Подаёт заявку, вносит правки по замечанию и отправляет её повторно.',
	manager: 'Согласует поездку или возвращает заявку автору с комментарием.',
	accountant: 'Проверяет и подтверждает фактические расходы после поездки.',
}

export const BUSINESS_TRIP_PARTICIPANTS: ProcessParticipant[] = [
	...new Set(getStages(BUSINESS_TRIP_PLAN).map((stage) => BUSINESS_TRIP_PLAN.stages[stage].role)),
].map((role) => ({
	id: role,
	name: ROLES[role],
	description: BUSINESS_TRIP_ROLES[role] ?? '',
}))

export const BUSINESS_TRIP_ASSIGNEES: Record<Stage, string> = {
	submit: 'Автором заявки становится сотрудник, который её создал.',
	review: 'Задание назначается непосредственному руководителю автора заявки.',
	revise: 'Заявка возвращается тому же сотруднику, который её подал.',
	expenses: 'После согласования задание получает бухгалтер подразделения автора.',
}

export function diagramLaneLabels(participants: ProcessParticipant[]) {
	const name = (role: Role) => participants.find(participant => participant.id === role)?.name
	return { employee: name('author'), manager: name('manager'), accounting: name('accountant') }
}
