export const artifactGroups = [
	{
		title: '',
		items: [
			{ id: 'specification', label: 'Спецификация приложения', icon: 'mdi-file-document-outline' },
			{ id: 'plan', label: 'План реализации', icon: 'mdi-format-list-checks' },
			{ id: 'debug', label: 'Отладка', icon: 'mdi-clipboard-check-outline' },
		],
	},
	{
		title: 'Состав приложения',
		items: [
			{ id: 'diagram', label: 'Диаграмма бизнес-процесса', icon: 'mdi-source-branch' },
			{ id: 'roles', label: 'Роли участников', icon: 'mdi-account-group-outline' },
			{ id: 'rules', label: 'Правила выбора роли', icon: 'mdi-account-switch-outline' },
			{ id: 'forms', label: 'Формы по этапам', icon: 'mdi-form-select' },
		],
	},
] as const

export const createArtifactTab = {
	id: 'create',
	label: 'Создать',
	icon: 'mdi-plus',
} as const

export type Artifact = (typeof artifactGroups)[number]['items'][number] | typeof createArtifactTab
export type ArtifactId = Artifact['id']
