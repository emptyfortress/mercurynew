import { ROLES, createPlan, getStages, type Role, type Stage } from '@/views/Assistent3'

export interface ProcessParticipant {
	id: string
	name: string
	description: string
	roleRule?: string
}

export const BUSINESS_TRIP_PLAN = createPlan()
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
