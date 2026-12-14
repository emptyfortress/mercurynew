export type Stage = 'submit' | 'review' | 'revise' | 'expenses'
export type Position = Stage | 'done'
export type Role = 'author' | 'manager' | 'director' | 'accountant'
export type Access = 'hidden' | 'read' | 'write'
export type Page = 'idea' | 'route' | 'preview' | 'check'

export const ROLES: Record<Role, string> = {
	author: 'Автор заявки',
	manager: 'Руководитель',
	director: 'Директор',
	accountant: 'Бухгалтер',
}
export const ROLE_OPTIONS = (Object.keys(ROLES) as Role[]).map(value => ({
	value,
	label: ROLES[value],
}))
export const TITLES: Record<Position, string> = {
	submit: 'Подача заявки',
	review: 'Согласование',
	revise: 'Доработка',
	expenses: 'Проверка расходов',
	done: 'Завершение',
}
export const TASK_TITLES: Record<Stage, string> = {
	submit: 'Подготовить заявку',
	review: 'Согласовать поездку',
	revise: 'Исправить заявку',
	expenses: 'Проверить расходы',
}
export const ACCESS: Record<Access, string> = {
	hidden: 'Скрыто',
	read: 'Для чтения',
	write: 'Можно изменить',
}
export interface IField {
	id: string
	label: string
	type: 'text' | 'date' | 'number'
}
export interface IStage {
	role: Role
	access: Record<string, Access>
	required: string[]
}
export interface IPlan {
	goal: string
	expenses: boolean
	approvalReturns: boolean
	fields: IField[]
	stages: Record<Stage, IStage>
}
export interface ITransition {
	label: string
	to: Position
}
export interface ITrial {
	at: Position
	values: Record<string, string>
	comment: string
	history: string[]
}
export interface IChange {
	title: string
	effects: string[]
	next: IPlan
}
export interface IIssue {
	id: string
	blocking: boolean
	stage: Stage
	message: string
	field?: string
}

export function createPlan(): IPlan {
	const fields: IField[] = [
		{ id: 'city', label: 'Место поездки', type: 'text' },
		{ id: 'date', label: 'Дата выезда', type: 'date' },
		{ id: 'purpose', label: 'Цель поездки', type: 'text' },
		{ id: 'cost', label: 'Плановая стоимость, ₽', type: 'number' },
		{ id: 'actual', label: 'Расходы по отчёту, ₽', type: 'number' },
	]
	const stage = (role: Role, writable: string[], required: string[]): IStage => ({
		role,
		access: Object.fromEntries(fields.map(({ id }) => [id, writable.includes(id) ? 'write' : 'read'])),
		required,
	})
	const stages = {
		submit: stage('author', ['city', 'date', 'purpose', 'cost'], ['city', 'date', 'purpose']),
		review: stage('manager', [], []),
		revise: stage('author', ['city', 'date', 'purpose'], ['cost']),
		expenses: stage('accountant', ['actual'], ['actual']),
	}
	for (const step of [stages.submit, stages.review, stages.revise]) step.access.actual = 'hidden'
	return { goal: '', expenses: false, approvalReturns: false, fields, stages }
}

export function copyPlan(plan: IPlan): IPlan {
	return JSON.parse(JSON.stringify(plan))
}

export function getStages(plan: IPlan): Stage[] {
	return plan.expenses ? ['submit', 'review', 'revise', 'expenses'] : ['submit', 'review', 'revise']
}

export function getTransitions(plan: IPlan, at: Position): ITransition[] {
	switch (at) {
		case 'submit': return [{ label: 'Отправить на согласование', to: 'review' }]
		case 'revise': return [{ label: 'Отправить повторно', to: 'review' }]
		case 'expenses': return [{ label: 'Подтвердить расходы', to: 'done' }]
		case 'review': return [
			{ label: 'Согласовать', to: plan.approvalReturns ? 'revise' : plan.expenses ? 'expenses' : 'done' },
			{ label: 'Вернуть на доработку', to: 'revise' },
		]
		case 'done': return []
	}
}

export function createTrial(): ITrial {
	return {
		at: 'submit',
		values: { city: 'Казань', date: '2027-04-12', purpose: 'Встреча с заказчиком' },
		comment: '',
		history: [],
	}
}

// Explore paths on which this field can still be empty. A mandatory, writable input
// ends such a path because the participant must supply a value before leaving.
function findMissingFields(plan: IPlan): IIssue[] {
	const issues: IIssue[] = []
	for (const field of plan.fields) {
		const pending: Position[] = ['submit']
		const visited = new Set<Position>()
		while (pending.length) {
			const at = pending.pop()!
			if (at === 'done' || visited.has(at)) continue
			visited.add(at)
			const stage = plan.stages[at]
			if (stage.required.includes(field.id)) {
				if (stage.access[field.id] !== 'write') issues.push({
					id: at + '-' + field.id, blocking: true, stage: at, field: field.id,
					message: 'Поле «' + field.label + '» может остаться пустым. На этапе «' +
						TITLES[at] + '» оно обязательно, но ' + ROLES[stage.role].toLowerCase() +
						' не может его заполнить.',
				})
				continue
			}
			pending.push(...getTransitions(plan, at).map(edge => edge.to))
		}
	}
	return issues
}

export function checkPlan(plan: IPlan): IIssue[] {
	const issues = findMissingFields(plan)
	const reached = new Set<Position>()
	const pending: Position[] = ['submit']
	while (pending.length) {
		const at = pending.pop()!
		if (reached.has(at)) continue
		reached.add(at)
		pending.push(...getTransitions(plan, at).map(edge => edge.to))
	}
	if (!reached.has('done')) issues.push({
		id: 'cycle', blocking: true, stage: 'review',
		message: 'Оба решения ведут на доработку. После повторной отправки заявка снова попадает на согласование. Выхода из цикла нет.',
	})
	if (plan.stages.review.role === plan.stages.submit.role) issues.push({
		id: 'self', blocking: false, stage: 'review',
		message: 'Заявку подаёт и согласует одна роль. Проверьте, допустимо ли это у вас.',
	})
	return issues
}

export function isFilled(field: IField, value = '') {
	if (!value.trim()) return false
	if (field.type === 'number') return Number.isFinite(Number(value)) && Number(value) >= 0
	if (field.type === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(value)
	return true
}

export function getTrialProblem(plan: IPlan, trial: ITrial, edge: ITransition): string {
	if (trial.at === 'done') return ''
	const { required } = plan.stages[trial.at]
	const missing = plan.fields.find(field => required.includes(field.id) && !isFilled(field, trial.values[field.id]))
	if (missing) {
		return trial.values[missing.id]?.trim()
			? 'Проверьте значение поля «' + missing.label + '».'
			: 'Заполните поле «' + missing.label + '».'
	}
	const invalid = plan.fields.find(field => trial.values[field.id] && !isFilled(field, trial.values[field.id]))
	if (invalid) return 'Проверьте значение поля «' + invalid.label + '».'
	if (edge.label === 'Вернуть на доработку' && !trial.comment.trim()) return 'Напишите, что автору нужно исправить.'
	return ''
}

export function advanceTrial(plan: IPlan, trial: ITrial, edge: ITransition) {
	if (trial.at === 'done' || !getTransitions(plan, trial.at).some(item =>
		item.label === edge.label && item.to === edge.to) || getTrialProblem(plan, trial, edge)) return false
	trial.history.push(ROLES[plan.stages[trial.at].role] + ' · ' + edge.label)
	trial.at = edge.to
	return true
}
