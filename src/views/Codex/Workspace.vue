<script setup lang="ts">
import { computed, ref, watch, type ComponentPublicInstance } from 'vue'
import { useEventListener, useStorage } from '@vueuse/core'
import { uid, useQuasar, type QTableProps, type TouchPanValue } from 'quasar'
import AssistantChat from '@/components/AssistantChat.vue'
import AssistantChatFab from '@/components/AssistantChatFab.vue'
import CooliconsChatPlus from '@/components/icons/CooliconsChatPlus.vue'
import EpAvatar from '@/components/icons/EpAvatar.vue'
import KeylineIconsBotSharp from '@/components/icons/KeylineIconsBotSharp.vue'
import { getAppPublicationStatusLabel } from '@/constants/appPublicationStatuses'
import { BUSINESS_TRIP_CHAT } from '@/constants/assistantChat'
import type { AssistantChatMessage } from '@/types/assistantChat'
import { createTrial, type IIssue, type ITrial, type Stage } from '@/views/Assistent3'
import ArtifactContent from './ArtifactContent.vue'
import {
	debugArtifact,
	diagramArtifact,
	formsArtifact,
	type Artifact,
	type ArtifactId,
	type ChatContext,
} from './Artifacts'
import ArtifactsMenu from './ArtifactsMenu.vue'
import ArtifactsPanel from './ArtifactsPanel.vue'
import {
	copyVersion, initialVersions, migrateVersions, nextVersion, type VersionedApplication,
} from './ApplicationVersions'
import ChatListItem from './ChatListItem.vue'
import DebugWorkspace from './DebugWorkspace.vue'
import ProcessParticipants from './ProcessParticipants.vue'

interface IApplication extends VersionedApplication {
	id: string
	title: string
	description?: string
	expanded: boolean
	pinned?: boolean
	createdAt?: number
	updatedAt?: number
	status?: number
}

interface IDebugSession {
	trial?: ITrial
	issues?: IIssue[]
}

interface IChat {
	id: string
	applicationId?: string
	title: string
	messages: AssistantChatMessage[]
	draft: string
	updatedAt: number
}

interface IWorkspace {
	applications: IApplication[]
	activeApplicationId: string | null
	activeChatId: string | null
	chats: IChat[]
}

const applicationTextFields = [
	{ key: 'title', label: 'Название', placeholder: 'Указать название' },
	{ key: 'description', label: 'Описание', placeholder: 'Добавить описание' },
] as const
type ApplicationTextField = typeof applicationTextFields[number]['key']

const demoChatId = 'business-trips-demo'
const demoSummaryId = 'business-trips-summary'
const demoApplicationDate = Date.UTC(2026, 11, 9)
const demoApplication = {
	id: 'business-trips',
	title: 'Командировки',
	expanded: true,
	author: 'Орлов П.С.',
	createdAt: demoApplicationDate,
	updatedAt: demoApplicationDate,
	status: 0,
}
const demoMessages: readonly AssistantChatMessage[] = [
	...BUSINESS_TRIP_CHAT,
	{
		id: demoSummaryId,
		role: 'assistant',
		text: 'Сотрудник подаёт заявку, руководитель согласует её или возвращает на доработку. После поездки бухгалтер проверяет расходы. Спецификацию, схему процесса и формы по этапам можно открыть в панели «Результаты».',
		sentAt: Date.UTC(2026, 11, 9, 11, 45),
	},
]
const emptyChatTitle = 'Новый чат'
const chatSuggestions = [
	'Уточни требования',
	'Составь план реализации',
	'Опиши бизнес-процесс',
	'Предложи формы по этапам',
]
const compactBreakpoint = 1080
const defaultArtifactsWidth = 472
const minArtifactsWidth = 320
const minChatWidth = 352
const resizeStep = 24
const dateFormat = new Intl.DateTimeFormat('ru-RU', { dateStyle: 'medium' })
const applicationDateFormat = new Intl.DateTimeFormat('ru-RU', {
	dateStyle: 'medium',
	timeStyle: 'short',
})
const nameDialogs = {
	createApplication: { title: 'Новое приложение', label: 'Название приложения', action: 'Создать' },
	renameChat: { title: 'Переименовать чат', label: 'Название чата', action: 'Сохранить' },
}
const quasar = useQuasar()
const compact = computed(() => quasar.screen.width <= compactBreakpoint)
const navigationWidth = computed(() => Math.min(256, quasar.screen.width - 24))
const layoutWidth = ref(0)
const workspaceWidth = computed(() => layoutWidth.value || quasar.screen.width)
const defaultDebugWidth = computed(() => Math.round(workspaceWidth.value * 0.7))
const preferredArtifactsWidth = ref(defaultArtifactsWidth)
const preferredDebugWidth = ref<number>()
const navigationOpen = ref(!compact.value)
const navigationDocked = computed(() => navigationOpen.value && !compact.value)
const artifactsMode = ref<'closed' | 'drawer' | 'expanded'>('closed')
const openedArtifacts = ref<Artifact[]>([])
const activeArtifact = ref<ArtifactId>()
const formStage = ref<Stage>('submit')
const debugSessions = ref<Record<string, IDebugSession>>({})
const usesDebugWidth = computed(() =>
	debugSession.value !== undefined && (
		activeArtifact.value === 'debug'
		|| activeArtifact.value === diagramArtifact.id
		|| activeArtifact.value === formsArtifact.id
	)
)
const maxArtifactsWidth = computed(() =>
	Math.max(
		usesDebugWidth.value && !navigationDocked.value ? defaultDebugWidth.value : 0,
		workspaceWidth.value - (navigationDocked.value ? navigationWidth.value : 0) - minChatWidth,
	)
)
const artifactsWidth = computed(() => {
	if (compact.value) {
		const width = usesDebugWidth.value
			? Math.max(minArtifactsWidth, defaultDebugWidth.value)
			: defaultArtifactsWidth
		return Math.min(width, workspaceWidth.value - 24)
	}
	const width = usesDebugWidth.value
		? preferredDebugWidth.value ?? defaultDebugWidth.value
		: preferredArtifactsWidth.value
	return Math.min(width, maxArtifactsWidth.value)
})
const chatCollapsed = computed(() => artifactsMode.value === 'expanded')
const artifactsDrawerOpen = computed({
	get: () => artifactsMode.value === 'drawer',
	set: (open) => {
		if (open) artifactsMode.value = 'drawer'
		else if (artifactsMode.value === 'drawer') artifactsMode.value = 'closed'
	},
})
const drawerTarget = ref<Element>()
const expandedTarget = ref<HTMLElement>()
const artifactsTarget = computed(() => chatCollapsed.value ? expandedTarget.value : drawerTarget.value)
const historyOpen = ref(false)
const focusChatId = ref<string>()
const nameDialogOpen = ref(false)
const nameDialogMode = ref<keyof typeof nameDialogs>('renameChat')
const nameDialog = computed(() => nameDialogs[nameDialogMode.value])
const renameItemId = ref<string>()
const nameDraft = ref('')
const deleteApplicationOpen = ref(false)
const deleteApplicationId = ref<string>()
const debugApplicationId = ref<string>()
const debugDialogOpen = computed({
	get: () => debugApplicationId.value !== undefined,
	set: (open) => {
		if (!open) debugApplicationId.value = undefined
	},
})
let resizeStartWidth = defaultArtifactsWidth

useEventListener('keydown', (event) => {
	if (
		event.defaultPrevented || event.repeat || event.altKey || event.shiftKey
		|| !(event.metaKey || event.ctrlKey) || event.code !== 'KeyB'
	) return

	event.preventDefault()
	navigationOpen.value = !navigationOpen.value
})
const workspace = useStorage<IWorkspace>('mercury-codex-workspace-v1', {
	applications: [{ ...demoApplication, ...initialVersions(true, demoApplicationDate, demoApplication.author) }],
	activeApplicationId: demoApplication.id,
	activeChatId: null,
	chats: [
		{
			id: demoChatId,
			applicationId: demoApplication.id,
			title: 'Согласование командировок',
			draft: '',
			updatedAt: Date.now(),
			messages: demoMessages.map((message) => ({ ...message })),
		},
	],
}, undefined, { mergeDefaults: true })

for (const application of workspace.value.applications) {
	migrateVersions(application, demoApplication)
}

const savedDemoChat = workspace.value.chats.find(({ id }) => id === demoChatId)
for (const message of savedDemoChat?.messages ?? []) {
	if (message.id === demoSummaryId) {
		message.text = message.text.replace('в панели «Артефакты»', 'в панели «Результаты»')
	}
	if (message.sentAt !== undefined) continue
	const demoMessage = demoMessages.find(({ id }) => id === message.id)
	if (demoMessage?.sentAt !== undefined) message.sentAt = demoMessage.sentAt
}

const chatHistory = computed(() =>
	[...workspace.value.chats].sort((first, second) => second.updatedAt - first.updatedAt)
)
const orderedApplications = computed(() =>
	[...workspace.value.applications].sort(
		(first, second) => Number(!!second.pinned) - Number(!!first.pinned)
	)
)
const activeApplication = computed(() => {
	const applicationId = workspace.value.activeApplicationId
	return workspace.value.applications.find(({ id }) => id === applicationId)
		?? orderedApplications.value[0]
})
const selectedVersion = computed(() => activeApplication.value?.versions.find(
	version => version.number === activeApplication.value?.activeVersion
))
const versionKey = computed(() => JSON.stringify([activeApplication.value?.id, selectedVersion.value?.number]))
const debugSession = computed(() => debugSessions.value[versionKey.value])
const versionRows = computed(() => [...(activeApplication.value?.versions ?? [])].reverse())
const versionColumns: QTableProps['columns'] = [
	{ name: 'number', label: 'Номер', field: 'number', align: 'right', headerStyle: 'width: 1px' },
	{ name: 'select', label: 'Текущая', field: 'number', align: 'center' },
	{
		name: 'status', label: 'Статус', field: 'status', align: 'left',
		format: status => getAppPublicationStatusLabel(status) ?? '—',
	},
	{ name: 'author', label: 'Автор', field: 'author', align: 'left' },
	{ name: 'date', label: 'Создано', field: 'createdAt', format: formatApplicationDate, align: 'left' },
	{ name: 'note', label: 'Заметка', field: 'note', align: 'left' },
	{ name: 'actions', label: '', field: 'number', align: 'right' },
]
const versionDialogOpen = ref(false)
const deleteVersionOpen = ref(false)
const versionNote = ref('')

const sourceNumber = ref<number>()

function showVersionDialog(number = activeApplication.value?.activeVersion) {
	sourceNumber.value = number
	versionNote.value = ''
	versionDialogOpen.value = true
}

function createVersion() {
	const application = activeApplication.value
	const source = application?.versions.find(version => version.number === sourceNumber.value)
	if (!application || !source) return
	copyVersion(application, source, versionNote.value)
	application.updatedAt = Date.now()
	versionDialogOpen.value = false
}

function deleteCurrentVersion() {
	const application = activeApplication.value
	if (!application || !selectedVersion.value || application.versions.length < 2) return

	const remaining = application.versions.filter(version => version.number !== application.activeVersion)
	delete debugSessions.value[versionKey.value]
	application.versions = remaining
	application.activeVersion = Math.max(...remaining.map(version => version.number))
	application.updatedAt = Date.now()
	deleteVersionOpen.value = false
}

watch(versionKey, () => {
	deleteVersionOpen.value = false
	formStage.value = 'submit'
	contextOverride.value = undefined
	debugInspectionContext.value = undefined
	versionDialogOpen.value = false
	debugDialogOpen.value = false
})
const applicationProperties = computed(() => {
	const application = activeApplication.value
	if (!application) return []

	const details = application.id === demoApplication.id
		? { ...demoApplication, ...application }
		: application
	const { author, createdAt, updatedAt, status } = details
	return [
		{ label: 'Версия', value: application.activeVersion },
		{ label: 'Автор', value: author ?? 'Вы' },
		{ label: 'Создано', value: formatApplicationDate(createdAt) },
		{ label: 'Изменено', value: formatApplicationDate(updatedAt) },
		{ label: 'Статус', value: getAppPublicationStatusLabel(status ?? 0) ?? '—' },
	]
})
const applicationToDelete = computed(() =>
	workspace.value.applications.find(({ id }) => id === deleteApplicationId.value)
)
const applicationGroups = computed(() =>
	orderedApplications.value.map((application) => ({
		application,
		chats: chatHistory.value.filter((chat) => getChatApplicationId(chat) === application.id),
	}))
)
const activeApplicationChats = computed(() =>
	applicationGroups.value.find(({ application }) => application.id === activeApplication.value?.id)
		?.chats ?? []
)
const hasArtifacts = computed(() => !!selectedVersion.value?.plan)
const activeChat = computed(() =>
	activeApplicationChats.value.find(({ id }) => id === workspace.value.activeChatId)
)
const artifactsVisible = computed(() =>
	hasArtifacts.value && artifactsMode.value !== 'closed'
)
const contextOverride = ref<ChatContext[]>()
const debugInspectionContext = ref<ChatContext>()
const debugDiagramContext = { ...diagramArtifact, label: 'Диаграмма' }
const questionContexts = computed<ChatContext[]>(() => {
	if (!hasArtifacts.value) return []
	if (contextOverride.value !== undefined) return contextOverride.value
	if (!artifactsVisible.value) return []

	if (activeArtifact.value === debugArtifact.id) {
		return [debugArtifact, debugInspectionContext.value ?? debugDiagramContext]
	}
	const artifact = openedArtifacts.value.find(({ id }) => id === activeArtifact.value)
	return artifact ? [artifact] : []
})
const questionContextIds = computed(() => {
	const ids = questionContexts.value.map(({ id }) => id)
	const app = activeApplication.value
	return app ? [`application:${app.id}:version:${app.activeVersion}`, ...ids] : ids
})
const selectedApplicationId = computed(() =>
	activeChat.value ? null : activeApplication.value?.id
)

watch(() => activeApplication.value?.id, () => {
	artifactsMode.value = 'closed'
})
watch([activeArtifact, artifactsVisible, () => activeChat.value?.id], () => {
	contextOverride.value = undefined
	if (activeArtifact.value !== debugArtifact.id || !artifactsVisible.value) {
		debugInspectionContext.value = undefined
	}
})

function getChatApplicationId(chat: IChat) {
	return chat.applicationId ?? demoApplication.id
}

function getApplicationHeaderClass(id: string) {
	return [
		'codex-workspace__application-header q-pl-none rounded-borders',
		{ 'codex-workspace__application-header_active': id === selectedApplicationId.value },
	]
}

function formatApplicationDate(timestamp?: number) {
	return timestamp === undefined ? '—' : applicationDateFormat.format(timestamp)
}

function getChatCaption(chat: IChat) {
	const applicationId = getChatApplicationId(chat)
	const application = workspace.value.applications.find(({ id }) => id === applicationId)
	const date = dateFormat.format(chat.updatedAt)
	return application ? `${application.title} · ${date}` : date
}

function getWorkspaceStyle(offset: number) {
	return {
		'--codex-height': `calc(100dvh - ${offset}px)`,
		height: 'var(--codex-height)',
	}
}

function setDrawerTarget(target: Element | ComponentPublicInstance | null) {
	// Keep the panel mounted while Quasar replaces the drawer at the breakpoint.
	if (target instanceof Element) drawerTarget.value = target
}

function setArtifactsWidth(width: number) {
	const resizedWidth = Math.max(
		minArtifactsWidth,
		Math.min(width, maxArtifactsWidth.value)
	)
	if (usesDebugWidth.value) preferredDebugWidth.value = resizedWidth
	else preferredArtifactsWidth.value = resizedWidth
}

const resizeArtifacts: NonNullable<TouchPanValue> = ({ isFirst, offset }) => {
	if (isFirst) resizeStartWidth = artifactsWidth.value
	setArtifactsWidth(resizeStartWidth - (offset?.x ?? 0))
}

function toggleChat() {
	const expand = !chatCollapsed.value
	if (expand) {
		navigationOpen.value = false
		contextOverride.value = undefined
	}
	artifactsMode.value = expand ? 'expanded' : 'drawer'
}

function openArtifact(artifact: Artifact) {
	if (!openedArtifacts.value.some(({ id }) => id === artifact.id)) {
		openedArtifacts.value.push(artifact)
	}
	activeArtifact.value = artifact.id
	if (artifactsMode.value === 'closed') artifactsMode.value = 'drawer'
}

function openStageForm(stage: Stage) {
	formStage.value = stage
	openArtifact(formsArtifact)
}

function selectQuestionContext(artifact: Artifact) {
	if (artifactsVisible.value && !chatCollapsed.value) {
		openArtifact(artifact)
		contextOverride.value = undefined
		return
	}
	contextOverride.value = [artifact]
}

function clearQuestionContext(id: string) {
	contextOverride.value = questionContexts.value.filter((context) => context.id !== id)
}

function setDebugInspectionContext(context?: ChatContext) {
	debugInspectionContext.value = context
	contextOverride.value = undefined
}

function closeArtifact(id: ArtifactId) {
	const index = openedArtifacts.value.findIndex((artifact) => artifact.id === id)
	if (index === -1) return

	openedArtifacts.value.splice(index, 1)
	if (id === formsArtifact.id) formStage.value = 'submit'
	if (activeArtifact.value === id) {
		activeArtifact.value = (openedArtifacts.value[index] ?? openedArtifacts.value[index - 1])?.id
	}
	if (!openedArtifacts.value.length) artifactsMode.value = 'closed'
}

function selectApplication(application: IApplication) {
	workspace.value.activeApplicationId = application.id
	workspace.value.activeChatId = null
	artifactsMode.value = 'closed'
	if (compact.value) navigationOpen.value = false
}

function selectChat(chat: IChat) {
	workspace.value.activeApplicationId = getChatApplicationId(chat)
	workspace.value.activeChatId = chat.id
	if (chatCollapsed.value) artifactsMode.value = 'drawer'
	if (compact.value) navigationOpen.value = false
}

function requestDebug() {
	if (activeApplication.value?.id === demoApplication.id) {
		debugApplicationId.value = demoApplication.id
	}
}

function startDebug() {
	const applicationId = debugApplicationId.value
	debugDialogOpen.value = false
	if (
		applicationId !== demoApplication.id || !hasArtifacts.value || activeArtifact.value !== 'debug'
	) return

	debugSessions.value[versionKey.value] ??= { trial: createTrial() }
	preferredDebugWidth.value = undefined
	navigationOpen.value = false
	artifactsMode.value = 'drawer'
}

function deleteChat(id: string) {
	const wasActive = workspace.value.activeChatId === id
	workspace.value.chats = workspace.value.chats.filter((chat) => chat.id !== id)
	if (wasActive) {
		workspace.value.activeChatId = null
		artifactsMode.value = 'closed'
	}
}

function showNameDialog(mode: keyof typeof nameDialogs, item?: { id: string; title: string }) {
	nameDialogMode.value = mode
	renameItemId.value = item?.id
	nameDraft.value = item?.title ?? ''
	nameDialogOpen.value = true
}

function saveName() {
	const title = nameDraft.value.trim()
	if (!title) return

	if (nameDialogMode.value === 'createApplication') {
		const now = Date.now()
		const application: IApplication = {
			id: uid(),
			title,
			expanded: true,
			author: 'Вы',
			createdAt: now,
			updatedAt: now,
			status: 0,
			...initialVersions(false, now),
		}
		workspace.value.applications.push(application)
		selectApplication(application)
	} else {
		const chat = workspace.value.chats.find(({ id }) => id === renameItemId.value)
		if (chat) chat.title = title
	}
	nameDialogOpen.value = false
}

function validApplicationTitle(value: string) {
	return Boolean(value.trim())
}

function saveApplicationText(application: IApplication, field: ApplicationTextField, text: string) {
	const value = field === 'title' ? text.trim() : text
	if (value === (application[field] ?? '')) return
	application[field] = value
	application.updatedAt = Date.now()
}

function handlePropertyEnter(event: KeyboardEvent, field: ApplicationTextField, save: () => void) {
	if (event.isComposing || (field === 'description' && !event.ctrlKey && !event.metaKey)) return
	event.preventDefault()
	save()
}

function confirmDeleteApplication(id: string) {
	deleteApplicationId.value = id
	deleteApplicationOpen.value = true
}

function deleteApplication() {
	const id = applicationToDelete.value?.id
	if (!id) return

	const wasActive = workspace.value.activeApplicationId === id
	workspace.value.applications = workspace.value.applications.filter((application) => application.id !== id)
	workspace.value.chats = workspace.value.chats.filter((chat) => getChatApplicationId(chat) !== id)
	if (wasActive) {
		workspace.value.activeApplicationId = orderedApplications.value[0]?.id ?? null
		workspace.value.activeChatId = null
	}
	if (id === demoApplication.id) {
		debugSessions.value = {}
		preferredDebugWidth.value = undefined
		artifactsMode.value = 'closed'
		openedArtifacts.value = []
		activeArtifact.value = undefined
	}
	deleteApplicationOpen.value = false
}

function addChat(application: IApplication) {
	const chat = {
		id: uid(),
		applicationId: application.id,
		title: '',
		messages: [],
		draft: '',
		updatedAt: Date.now(),
	}
	application.expanded = true
	workspace.value.chats.unshift(chat)
	return chat
}

function createChat(application: IApplication) {
	const chat = addChat(application)
	focusChatId.value = chat.id
	historyOpen.value = false
	selectChat(chat)
}

function updateMessages(chat: IChat, messages: AssistantChatMessage[]) {
	chat.messages = messages
	chat.updatedAt = Date.now()
	const firstMessage = messages[0]
	if (!chat.title && firstMessage) {
		const title = firstMessage.text.replace(/\s+/g, ' ')
		chat.title = title.length > 72 ? title.slice(0, 71).trimEnd() + '…' : title
	}
}
</script>

<template lang="pug">
q-page.codex-workspace(:style-fn='getWorkspaceStyle')
	q-layout.fit(container view='hhh Lpr fff' @resize='layoutWidth = $event.width')
		q-drawer.codex-workspace__navigation-drawer(
			v-model='navigationOpen'
			:behavior='compact ? "mobile" : "desktop"'
			:width='navigationWidth'
			show-if-above
			bordered
			no-swipe-open
		)
			nav.codex-workspace__navigation.fit.column.no-wrap(aria-labelledby='codex-nav-title')
				.q-pa-md
					.row.items-center.no-wrap.q-gutter-x-sm
						q-btn(
							flat round dense color='primary'
							icon='mdi-dock-left' title='Свернуть левую панель'
							:aria-expanded='navigationOpen'
							@click='navigationOpen = false'
						)
						template(v-if='historyOpen')
							q-btn(
								flat round dense color='primary'
								icon='mdi-arrow-left' title='К приложениям'
								@click='historyOpen = false'
							)
							h2.codex-workspace__section-title.col#codex-nav-title История
					.row.items-center.no-wrap.q-gutter-x-sm.q-mt-sm(v-if='!historyOpen')
						h2.codex-workspace__section-title.col#codex-nav-title Приложения
						q-btn(
							flat round dense color='primary'
							icon='mdi-plus' title='Новое приложение'
							aria-haspopup='dialog'
							@click='showNameDialog("createApplication")'
						)
				.col.overflow-auto.q-pa-sm
					q-list(v-if='historyOpen' dense)
						ChatListItem(
							v-for='chat in chatHistory'
							:key='chat.id'
							:title='chat.title || emptyChatTitle'
							:active='chat.id === activeChat?.id'
							:caption='getChatCaption(chat)'
							@select='selectChat(chat)'
							@rename='showNameDialog("renameChat", chat)'
							@delete='deleteChat(chat.id)'
						)
					q-list(v-else='' dense)
						q-expansion-item(
							v-for='{ application, chats } in applicationGroups'
							:key='application.id'
							v-model='application.expanded'
							:label='application.title'
							dense dense-toggle switch-toggle-side expand-icon-toggle
							expand-icon='mdi-chevron-right'
							expanded-icon='mdi-chevron-down'
							expand-icon-class='codex-workspace__application-chevron'
							:header-class='getApplicationHeaderClass(application.id)'
						)
							template(v-slot:header='')
								q-item-section
									q-btn.codex-workspace__application-title(
										flat dense no-caps align='left'
										:title='application.title'
										:aria-current='application.id === selectedApplicationId'
										@click='selectApplication(application)'
									)
										span.ellipsis.text-weight-medium {{ application.title }}
								q-item-section.q-pl-xs(v-if='application.pinned' side)
									q-icon(name='mdi-pin-outline' color='primary' size='16px')
								q-item-section.q-pl-xs(side)
									q-btn.codex-workspace__application-actions(
										flat round dense size='sm' color='primary'
										icon='mdi-dots-vertical'
										:title='"Действия с приложением «" + application.title + "»"'
										aria-haspopup='menu'
										@click.stop=''
										@keyup.stop=''
									)
										q-menu(auto-close anchor='bottom right' self='top right')
											q-list(dense role='menu')
												q-item(
													clickable role='menuitem'
													@click='application.pinned = !application.pinned'
												)
													q-item-section(avatar)
														q-icon(
															:name='application.pinned ? "mdi-pin-off-outline" : "mdi-pin-outline"'
															size='18px'
														)
													q-item-section
														| {{ application.pinned ? 'Открепить' : 'Закрепить' }}
												q-separator
												q-item.text-negative(
													clickable role='menuitem'
													@click='confirmDeleteApplication(application.id)'
												)
													q-item-section(avatar)
														q-icon(name='mdi-delete-outline' size='18px')
													q-item-section Удалить приложение
												q-separator
												q-item(clickable role='menuitem' @click='createChat(application)')
													q-item-section(avatar)
														q-icon(size='18px' aria-hidden='true')
															CooliconsChatPlus
													q-item-section Новый чат
							q-list.q-pl-sm(dense)
								ChatListItem(
									v-for='chat in chats'
									:key='chat.id'
									:title='chat.title || emptyChatTitle'
									:active='chat.id === activeChat?.id'
									@select='selectChat(chat)'
									@rename='showNameDialog("renameChat", chat)'
									@delete='deleteChat(chat.id)'
								)
				.col-auto.q-pa-sm(v-if='!historyOpen')
					q-separator
					q-btn.full-width.q-mt-sm(
						flat no-caps align='left' color='primary'
						icon='mdi-history' label='История'
						@click='historyOpen = true'
					)
		q-drawer(
			:key='compact ? "compact-artifacts" : "desktop-artifacts"'
			v-model='artifactsDrawerOpen'
			side='right'
			:behavior='compact ? "mobile" : "desktop"'
			:width='artifactsWidth'
			bordered
			no-swipe-open
		)
			.relative-position.fit
				div.fit(:ref='setDrawerTarget')
				.codex-workspace__artifacts-resizer(
					v-if='artifactsDrawerOpen && !compact'
					v-touch-pan.horizontal.mouse.preserveCursor='resizeArtifacts'
					role='separator'
					tabindex='0'
					title='Изменить ширину правой панели'
					aria-labelledby='codex-artifacts-title'
					aria-orientation='vertical'
					:aria-valuemin='minArtifactsWidth'
					:aria-valuemax='maxArtifactsWidth'
					:aria-valuenow='artifactsWidth'
					@keydown.left.prevent='setArtifactsWidth(artifactsWidth + resizeStep)'
					@keydown.right.prevent='setArtifactsWidth(artifactsWidth - resizeStep)'
				)
		q-page-container.codex-workspace__center
			div.fit(v-show='chatCollapsed' ref='expandedTarget')
			.codex-workspace__chat.fit.column.no-wrap(v-show='!chatCollapsed')
				header.codex-workspace__chat-header.row.items-center.no-wrap.q-gutter-x-sm
					q-btn(
						v-if='!navigationOpen'
						flat round dense color='primary'
						icon='mdi-dock-left' title='Показать левую панель'
						:aria-expanded='navigationOpen'
						@click='navigationOpen = true'
					)
					.codex-workspace__chat-heading.col
						q-breadcrumbs.text-caption.q-mb-xs(v-if='activeApplication' separator='›' gutter='xs')
							q-breadcrumbs-el(label='Приложения')
							q-breadcrumbs-el(:label='activeApplication.title')
						h1.codex-workspace__chat-title.ellipsis
							template(v-if='activeChat') {{ activeChat.title || emptyChatTitle }}
							template(v-else-if='activeApplication') Свойства приложения
							template(v-else='') Приложения
					q-btn-dropdown(
						v-if='activeChat && activeApplication'
						flat dense no-caps color='primary'
						:label='"Версия " + activeApplication.activeVersion'
					)
						q-list(dense)
							q-item(
								v-for='version in versionRows' :key='version.number'
								clickable v-close-popup :active='version.number === activeApplication.activeVersion'
								@click='activeApplication.activeVersion = version.number'
							)
								q-item-section Версия {{ version.number }}
								q-item-section(v-if='version.number === activeApplication.activeVersion' side)
									q-icon(name='mdi-check' size='16px')
							q-separator
							q-item(clickable v-close-popup @click='showVersionDialog()')
								q-item-section Создать версию
					ArtifactsMenu(
						v-if='activeChat && hasArtifacts'
						:icon-only='compact'
						@open='openArtifact'
					)
				AssistantChat.codex-workspace__conversation.col(
					v-if='activeChat'
					:key='activeChat.id'
					:messages='activeChat.messages'
					:context-ids='questionContextIds'
					:autofocus='activeChat.id === focusChatId'
					placeholder='Ваш запрос агенту'
					:suggestions='chatSuggestions'
					v-model:draft='activeChat.draft'
					@update:messages='updateMessages(activeChat, $event)'
				)
					template(v-if='hasArtifacts' v-slot:composer-context='')
						ArtifactsMenu(
							context-picker
							:contexts='questionContexts'
							@open='selectQuestionContext'
							@clear='clearQuestionContext'
						)
					template(v-slot:assistant-icon='')
						q-icon(size='16px' aria-hidden='true')
							KeylineIconsBotSharp
					template(v-slot:user-icon='')
						q-icon(size='16px' aria-hidden='true')
							EpAvatar
					template(v-slot:empty='')
						.codex-workspace__empty.text-center.q-px-md
							h2.codex-workspace__section-title Что нужно настроить?
							p.q-mt-sm.q-mb-none Опишите задачу для приложения «{{ activeApplication?.title }}».
				.col.overflow-auto.q-pa-md(v-else-if='activeApplication')
					.codex-workspace__application-properties(:key='activeApplication.id')
						.column.items-start
							dl.codex-workspace__property-list.q-ma-none
								template(v-for='field in applicationTextFields' :key='field.key')
									dt.text-weight-medium {{ field.label }}
									dd.q-ma-none
										button.codex-workspace__property-value(type='button' :title='field.label')
											| {{ activeApplication[field.key] || field.placeholder }}
											q-popup-edit(
												:model-value='activeApplication[field.key] ?? ""'
												:validate='field.key === "title" ? validApplicationTitle : undefined'
												auto-save fit v-slot='scope'
												@update:model-value='saveApplicationText(activeApplication, field.key, $event)'
											)
												q-input(
													v-model='scope.value' :label='field.label'
													:type='field.key === "description" ? "textarea" : "text"'
													:autogrow='field.key === "description"'
													:error='field.key === "title" && !validApplicationTitle(scope.value)'
													error-message='Введите название'
													dense autofocus hide-bottom-space
													@keydown.enter='handlePropertyEnter($event, field.key, scope.set)'
												)
							q-btn.q-mt-sm(outline dense no-caps size='sm' color='primary' label='Архивировать')
							q-btn.q-mt-sm(
								outline dense no-caps size='sm' color='negative' label='Удалить приложение'
								aria-haspopup='dialog' @click='confirmDeleteApplication(activeApplication.id)'
							)
						dl.codex-workspace__property-list.q-ma-none
							template(v-for='{ label, value } in applicationProperties' :key='label')
								dt.text-weight-medium {{ label }}
								dd.q-ma-none {{ value }}
						.column.q-gutter-y-sm
							q-btn(outline dense no-caps size='sm' color='primary' label='Создать версию на основе')
							q-btn(outline dense no-caps size='sm' color='primary' label='Опубликовать')
							q-btn(
								outline dense no-caps size='sm' color='negative' label='Удалить версию'
								:disable='activeApplication.versions.length < 2'
								@click='deleteVersionOpen = true'
							)
					q-table.codex-workspace__versions.q-mt-md(
						title='Версии' flat bordered dense hide-bottom row-key='number'
						:rows='versionRows' :columns='versionColumns' :pagination='{ rowsPerPage: 0 }'
					)
						template(v-slot:body-cell-note='cell')
							q-td(:props='cell')
								button.codex-workspace__property-value(
									:key='activeApplication.id' type='button' :title='"Заметка к версии " + cell.row.number'
								)
									| {{ cell.row.note || 'Добавить заметку' }}
									q-popup-edit(
										v-model='cell.row.note' auto-save fit v-slot='scope'
										@save='activeApplication.updatedAt = Date.now()'
									)
										q-input(
											v-model='scope.value' label='Заметка' type='textarea' dense autogrow autofocus
											@keydown.ctrl.enter.prevent='scope.set()' @keydown.meta.enter.prevent='scope.set()'
										)
						template(v-slot:body-cell-select='cell')
							q-td(:props='cell')
								q-checkbox(
									dense color='primary'
									:model-value='cell.row.number === activeApplication.activeVersion'
									:title='"Текущая версия · " + cell.row.number'
									@update:model-value='activeApplication.activeVersion = cell.row.number'
								)
						template(v-slot:body-cell-actions='cell')
							q-td(:props='cell' auto-width)
								q-btn(
									flat round dense size='sm' color='primary' icon='mdi-dots-vertical'
									:title='"Действия с версией " + cell.row.number' aria-haspopup='menu'
								)
									q-menu(auto-close anchor='bottom right' self='top right')
										q-list(dense role='menu')
											q-item(clickable role='menuitem')
												q-item-section Опубликовать
											q-item(clickable role='menuitem' @click='showVersionDialog(cell.row.number)')
												q-item-section Создать версию
											q-item(clickable role='menuitem')
												q-item-section Архивировать
					q-btn.q-mt-md(
						v-if='!activeApplicationChats.length'
						outline no-caps color='primary'
						icon='mdi-plus' label='Создать чат'
						@click='createChat(activeApplication)'
					)
				.codex-workspace__empty.text-center.q-px-md(v-else='')
					h2.codex-workspace__section-title Нет приложений
					q-btn.q-mt-md(
						outline no-caps color='primary'
						icon='mdi-plus' label='Создать приложение'
						@click='showNameDialog("createApplication")'
					)
		AssistantChatFab(
			v-if='chatCollapsed && artifactsVisible && activeChat'
			:key='activeArtifact'
			:messages='activeChat.messages'
			:context-ids='questionContextIds'
			v-model:draft='activeChat.draft'
			@update:messages='updateMessages(activeChat, $event)'
		)
			template(v-slot:composer-context='')
				.row.items-center.no-wrap.q-gutter-x-xs
					ArtifactsMenu(
						context-picker allow-context-change
						:icon-only='questionContexts.length > 0'
						:contexts='questionContexts'
						@open='selectQuestionContext'
						@clear='clearQuestionContext'
					)
	q-dialog(
		v-model='versionDialogOpen' backdrop-filter='blur(4px) saturate(150%)'
		aria-labelledby='codex-version-dialog-title'
	)
		q-card(v-if='activeApplication && sourceNumber' style='width: 400px')
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-form(@submit='createVersion')
				q-card-section
					h2.text-h6.q-my-none#codex-version-dialog-title Создать версию {{ nextVersion(activeApplication) }}
					.text-caption На основе версии {{ sourceNumber }}
				q-card-section.q-pt-none
					q-input(v-model='versionNote' outlined autofocus autogrow label='Заметка (необязательно)')
				q-card-actions(align='right')
					q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
					q-btn(unelevated no-caps color='primary' label='Создать' type='submit')

	q-dialog(
		v-model='nameDialogOpen'
		backdrop-filter='blur(4px) saturate(150%)'
		aria-labelledby='codex-name-dialog-title'
	)
		q-card(style='width: 400px')
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-form(@submit='saveName')
				q-card-section
					.text-h6#codex-name-dialog-title {{ nameDialog.title }}
				q-card-section
					q-input(
						v-model='nameDraft'
						:label='nameDialog.label'
						:placeholder='nameDialogMode === "renameChat" ? emptyChatTitle : undefined'
						outlined dense autofocus
					)
				q-card-actions(align='right')
					q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
					q-btn(
						unelevated no-caps color='primary'
						:label='nameDialog.action'
						type='submit'
						:disable='!nameDraft.trim()'
					)
	q-dialog(
		v-model='deleteVersionOpen' backdrop-filter='blur(4px) saturate(150%)'
		aria-labelledby='codex-delete-version-title'
	)
		q-card(style='width: 400px')
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-card-section
				.text-h6#codex-delete-version-title Удалить версию {{ selectedVersion?.number }}?
			q-card-actions(align='right')
				q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
				q-btn(unelevated no-caps color='negative' label='Удалить версию' @click='deleteCurrentVersion')
	q-dialog(
		v-model='deleteApplicationOpen'
		backdrop-filter='blur(4px) saturate(150%)'
		aria-labelledby='codex-delete-application-title'
	)
		q-card(style='width: 400px')
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-card-section
				.text-h6#codex-delete-application-title Удалить приложение?
			q-card-section
				| Приложение «{{ applicationToDelete?.title }}» и все его чаты будут удалены.
			q-card-actions(align='right')
				q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
				q-btn(
					unelevated no-caps color='negative' label='Удалить'
					:disable='!applicationToDelete'
					@click='deleteApplication'
				)
	q-dialog(
		v-model='debugDialogOpen'
		backdrop-filter='blur(4px) saturate(150%)'
		aria-labelledby='codex-debug-dialog-title'
		aria-describedby='codex-debug-dialog-message'
	)
		q-card(style='width: 400px')
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-card-section
				h2.text-h6.q-my-none#codex-debug-dialog-title Запуск отладки
			q-card-section.q-pt-none#codex-debug-dialog-message
				| Пройдите маршрут пробной заявки от лица участников процесса.
			q-card-actions(align='right')
				q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
				q-btn(unelevated no-caps color='primary' label='Запустить отладку' @click='startDebug')
	Teleport(v-if='openedArtifacts.length && artifactsTarget && selectedVersion?.plan' :to='artifactsTarget')
		ArtifactsPanel(
			:key='versionKey'
			:version='selectedVersion'
			v-show='artifactsVisible'
			v-model='activeArtifact'
			:expanded='chatCollapsed'
			:tabs='openedArtifacts'
			@toggle-chat='toggleChat'
			@close-tab='closeArtifact'
			@close='artifactsMode = "closed"'
			@request-debug='requestDebug'
		)
			template(v-if='debugSession' v-slot:debug='')
				DebugWorkspace(
					v-if='debugSession && artifactsVisible && activeArtifact === "debug"'
					v-model:trial='debugSession.trial'
					v-model:issues='debugSession.issues'
					:plan='selectedVersion.plan'
					v-model:participants='selectedVersion.participants'
					v-model:document-view-roles='selectedVersion.documentViewRoles'
					@edit-form='openStageForm'
					@inspection-context='setDebugInspectionContext'
				)
			template(v-slot:forms='')
				ArtifactContent(:version='selectedVersion' artifact-id='forms' v-model:selected-stage='formStage')
			template(v-slot:participants='{ artifactId }')
				ProcessParticipants(
					v-if='artifactsVisible && activeArtifact === artifactId'
					v-model='selectedVersion.participants'
					:show-role-rules='artifactId === "roles"'
				)
			template(v-slot:menu='')
				ArtifactsMenu(icon-only inside-panel @open='openArtifact')
			template(v-slot:navigation='')
				q-btn(
					v-if='chatCollapsed && !navigationOpen'
					flat round dense color='primary'
					icon='mdi-dock-left' title='Показать левую панель'
					:aria-expanded='navigationOpen'
					@click='navigationOpen = true'
				)
</template>

<style scoped lang="scss">
.codex-workspace {
	color: var(--dark2);
}

.codex-workspace__center {
	height: var(--codex-height);
}

.codex-workspace :deep(.codex-workspace__navigation-drawer) {
	background: var(--bg-panel);
}

.codex-workspace__navigation :deep(.codex-workspace__application-chevron) {
	min-width: 32px;
	padding-inline-end: 8px;
}

.codex-workspace__navigation :deep(.codex-workspace__application-header_active) {
	background: var(--selection);
	color: var(--dark2);
}

.codex-workspace__versions :deep(tr:has(.q-checkbox[aria-checked='true'])) {
	background: var(--selection);
}

.codex-workspace__application-title :deep(.q-btn__content) {
	min-width: 0;
}

.codex-workspace__application-properties {
	display: flex;
	flex-wrap: wrap;
	align-items: flex-start;
	gap: 16px 3rem;
}

.codex-workspace__property-list {
	display: grid;
	max-width: min(100%, 32rem);
	grid-template-columns: max-content minmax(0, 1fr);
	gap: 12px 16px;
	overflow-wrap: anywhere;
}

.codex-workspace__property-value {
	max-width: 100%;
	padding: 0;
	border: 0;
	border-bottom: 1px dotted currentColor;
	background: transparent;
	color: inherit;
	font: inherit;
	text-align: start;
	white-space: pre-wrap;
	overflow-wrap: anywhere;
	cursor: pointer;
}

@media (hover: hover) {
	.codex-workspace__application-actions {
		opacity: 0;
		pointer-events: none;
	}

	.codex-workspace__navigation :deep(.codex-workspace__application-header:hover)
		.codex-workspace__application-actions,
	.codex-workspace__application-actions:focus-visible {
		opacity: 1;
		pointer-events: auto;
	}
}

.codex-workspace__artifacts-resizer {
	position: absolute;
	inset: 0 auto 0 0;
	z-index: 1;
	width: 10px;
	cursor: col-resize;
	touch-action: pan-y;
}

.codex-workspace__artifacts-resizer::before {
	position: absolute;
	inset: 0 auto 0 0;
	width: 2px;
	content: '';
}

.codex-workspace__artifacts-resizer:hover::before,
.codex-workspace__artifacts-resizer:active::before,
.codex-workspace__artifacts-resizer:focus-visible::before {
	background: var(--dvblue);
}

.codex-workspace__chat {
	min-width: 0;
}

.codex-workspace__chat-header {
	min-height: 60px;
	padding: 8px 16px;
	border-bottom: 1px solid var(--my-border-color);
}

.codex-workspace__chat-title,
.codex-workspace__section-title {
	margin: 0;
	font-size: 1rem;
	font-weight: 600;
	line-height: 1.5;
}

.codex-workspace__chat-heading {
	min-width: 0;
}

.codex-workspace__conversation {
	width: min(100%, 840px);
	align-self: center;
	padding: 16px 8px 8px;

	:deep(.q-message-text--sent) {
		background-color: #b0c4d3;

		&:last-child::before {
			border-bottom-color: #b0c4d3;
		}
	}
}

.codex-workspace__empty {
	margin-top: clamp(32px, 12vh, 112px);
}
</style>
