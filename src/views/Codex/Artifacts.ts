export interface ChatContext {
	id: string
	label: string
	icon: string
}

export const debugArtifact = {
	id: 'debug',
	label: 'Отладка',
	icon: 'mdi-clipboard-check-outline',
} as const

export const diagramArtifact = {
	id: 'diagram',
	label: 'Диаграмма бизнес-процесса',
	icon: 'mdi-source-branch',
} as const

export const formsArtifact = {
	id: 'forms',
	label: 'Формы по этапам',
	icon: 'mdi-form-select',
} as const

const planningArtifacts = [
	{ id: 'specification', label: 'Спецификация приложения', icon: 'mdi-file-document-outline' },
	{ id: 'plan', label: 'План реализации', icon: 'mdi-format-list-checks' },
] as const

const applicationContents = {
	title: 'Состав приложения',
	items: [
		diagramArtifact,
		{ id: 'roles', label: 'Роли участников', icon: 'mdi-account-group-outline' },
		formsArtifact,
	],
} as const

export const artifactGroups = [
	{ title: '', items: planningArtifacts },
	applicationContents,
	{ title: '', items: [debugArtifact] },
] as const

export const contextArtifactGroups = [
	{ title: '', items: [...planningArtifacts, debugArtifact] },
	applicationContents,
] as const

export const createArtifactTab = {
	id: 'create',
	label: 'Создать',
	icon: 'mdi-plus',
} as const

export type Artifact = (typeof artifactGroups)[number]['items'][number] | typeof createArtifactTab
export type ArtifactId = Artifact['id']
