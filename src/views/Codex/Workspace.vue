<script setup lang="ts">
import { computed, ref, watch, type ComponentPublicInstance } from 'vue'
import { useEventListener, useStorage } from '@vueuse/core'
import { uid, useQuasar, type TouchPanValue } from 'quasar'
import AssistantChat from '@/components/AssistantChat.vue'
import CooliconsChatPlus from '@/components/icons/CooliconsChatPlus.vue'
import KeylineIconsBotSharp from '@/components/icons/KeylineIconsBotSharp.vue'
import { BUSINESS_TRIP_CHAT } from '@/constants/assistantChat'
import type { AssistantChatMessage } from '@/types/assistantChat'
import type { Artifact, ArtifactId } from './Artifacts'
import ArtifactsMenu from './ArtifactsMenu.vue'
import ArtifactsPanel from './ArtifactsPanel.vue'
import ChatListItem from './ChatListItem.vue'

interface IApplication {
	id: string
	title: string
	expanded: boolean
	pinned?: boolean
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

const demoChatId = 'business-trips-demo'
const demoApplication = { id: 'business-trips', title: 'Командировки', expanded: true }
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
const nameDialogs = {
	createApplication: { title: 'Новое приложение', label: 'Название приложения', action: 'Создать' },
	renameApplication: {
		title: 'Переименовать приложение',
		label: 'Название приложения',
		action: 'Сохранить',
	},
	renameChat: { title: 'Переименовать чат', label: 'Название чата', action: 'Сохранить' },
}
const quasar = useQuasar()
const compact = computed(() => quasar.screen.width <= compactBreakpoint)
const navigationWidth = computed(() => Math.min(256, quasar.screen.width - 24))
const preferredArtifactsWidth = ref(defaultArtifactsWidth)
const navigationOpen = ref(!compact.value)
const navigationDocked = computed(() => navigationOpen.value && !compact.value)
const maxArtifactsWidth = computed(() =>
	quasar.screen.width - (navigationDocked.value ? navigationWidth.value : 0) - minChatWidth
)
const artifactsWidth = computed(() =>
	compact.value
		? Math.min(defaultArtifactsWidth, quasar.screen.width - 24)
		: Math.min(preferredArtifactsWidth.value, maxArtifactsWidth.value)
)
const artifactsMode = ref<'closed' | 'drawer' | 'expanded'>('closed')
const openedArtifacts = ref<Artifact[]>([])
const activeArtifact = ref<ArtifactId>()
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
	applications: [{ ...demoApplication }],
	activeApplicationId: demoApplication.id,
	activeChatId: demoChatId,
	chats: [
		{
			id: demoChatId,
			applicationId: demoApplication.id,
			title: 'Согласование командировок',
			draft: '',
			updatedAt: Date.now(),
			messages: [
				...BUSINESS_TRIP_CHAT.map((message) => ({ ...message })),
				{
					id: 'business-trips-summary',
					role: 'assistant',
					text: 'Сотрудник подаёт заявку, руководитель согласует её или возвращает на доработку. После поездки бухгалтер проверяет расходы. Спецификацию, схему процесса и формы по этапам можно открыть в панели «Артефакты».',
				},
			],
		},
	],
}, undefined, { mergeDefaults: true })

const chatHistory = computed(() =>
	[...workspace.value.chats].sort((first, second) => second.updatedAt - first.updatedAt)
)
const orderedApplications = computed(() =>
	[...workspace.value.applications].sort(
		(first, second) => Number(!!second.pinned) - Number(!!first.pinned)
	)
)
const activeApplication = computed(() =>
	workspace.value.applications.find(({ id }) => id === workspace.value.activeApplicationId)
		?? orderedApplications.value[0]
)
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
const activeChat = computed(() =>
	activeApplicationChats.value.find(({ id }) => id === workspace.value.activeChatId)
		?? activeApplicationChats.value[0]
)

watch(() => activeApplication.value?.id, () => {
	artifactsMode.value = 'closed'
})

function getChatApplicationId(chat: IChat) {
	return chat.applicationId ?? demoApplication.id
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
	preferredArtifactsWidth.value = Math.max(
		minArtifactsWidth,
		Math.min(width, maxArtifactsWidth.value)
	)
}

const resizeArtifacts: NonNullable<TouchPanValue> = ({ isFirst, offset }) => {
	if (isFirst) resizeStartWidth = artifactsWidth.value
	setArtifactsWidth(resizeStartWidth - (offset?.x ?? 0))
}

function toggleChat() {
	artifactsMode.value = chatCollapsed.value ? 'drawer' : 'expanded'
}

function openArtifact(artifact: Artifact) {
	if (!openedArtifacts.value.some(({ id }) => id === artifact.id)) {
		openedArtifacts.value.push(artifact)
	}
	activeArtifact.value = artifact.id
	if (artifactsMode.value === 'closed') artifactsMode.value = 'drawer'
}

function closeArtifact(id: ArtifactId) {
	const index = openedArtifacts.value.findIndex((artifact) => artifact.id === id)
	if (index === -1) return

	openedArtifacts.value.splice(index, 1)
	if (activeArtifact.value === id) {
		activeArtifact.value = (openedArtifacts.value[index] ?? openedArtifacts.value[index - 1])?.id
	}
	if (!openedArtifacts.value.length) artifactsMode.value = 'closed'
}

function selectChat(chat: IChat) {
	workspace.value.activeApplicationId = getChatApplicationId(chat)
	workspace.value.activeChatId = chat.id
	if (compact.value) navigationOpen.value = false
}

function deleteChat(id: string) {
	const wasActive = activeChat.value?.id === id
	workspace.value.chats = workspace.value.chats.filter((chat) => chat.id !== id)
	if (wasActive) workspace.value.activeChatId = activeApplicationChats.value[0]?.id ?? null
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
		const id = uid()
		workspace.value.applications.push({ id, title, expanded: true })
		workspace.value.activeApplicationId = id
		workspace.value.activeChatId = null
	} else {
		const items = nameDialogMode.value === 'renameApplication'
			? workspace.value.applications
			: workspace.value.chats
		const item = items.find(({ id }) => id === renameItemId.value)
		if (item) item.title = title
	}
	nameDialogOpen.value = false
}

function confirmDeleteApplication(id: string) {
	deleteApplicationId.value = id
	deleteApplicationOpen.value = true
}

function deleteApplication() {
	const id = applicationToDelete.value?.id
	if (!id) return

	const wasActive = activeApplication.value?.id === id
	workspace.value.applications = workspace.value.applications.filter((application) => application.id !== id)
	workspace.value.chats = workspace.value.chats.filter((chat) => getChatApplicationId(chat) !== id)
	if (wasActive) {
		workspace.value.activeApplicationId = orderedApplications.value[0]?.id ?? null
		workspace.value.activeChatId = activeApplicationChats.value[0]?.id ?? null
	}
	if (id === demoApplication.id) {
		artifactsMode.value = 'closed'
		openedArtifacts.value = []
		activeArtifact.value = undefined
	}
	deleteApplicationOpen.value = false
}

function createChat(application: IApplication) {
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
	q-layout.fit(container view='hhh Lpr fff')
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
							dense dense-toggle switch-toggle-side
							expand-icon='mdi-chevron-right'
							expanded-icon='mdi-chevron-down'
							expand-icon-class='codex-workspace__application-chevron'
							header-class='codex-workspace__application-header q-pl-none rounded-borders'
						)
							template(v-slot:header='')
								q-item-section
									q-item-label.text-weight-medium(lines='1' :title='application.title')
										| {{ application.title }}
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
												q-item(
													clickable role='menuitem'
													@click='showNameDialog("renameApplication", application)'
												)
													q-item-section(avatar)
														q-icon(name='mdi-pencil-outline' size='18px')
													q-item-section Переименовать
												q-separator
												q-item.text-negative(
													clickable role='menuitem'
													@click='confirmDeleteApplication(application.id)'
												)
													q-item-section(avatar)
														q-icon(name='mdi-delete-outline' size='18px')
													q-item-section Удалить приложение
							q-list.q-pl-sm(dense)
								q-btn.full-width(
									flat no-caps align='left' color='primary'
									@click='createChat(application)'
								)
									q-icon.on-left(aria-hidden='true')
										CooliconsChatPlus
									span Новый чат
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
					title='Изменить ширину панели артефактов'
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
							| {{ activeChat ? activeChat.title || emptyChatTitle : activeApplication?.title || 'Приложения' }}
					ArtifactsMenu(
						v-if='activeApplication?.id === demoApplication.id'
						:icon-only='compact'
						@open='openArtifact'
					)
				AssistantChat.codex-workspace__conversation.col(
					v-if='activeChat'
					:key='activeChat.id'
					:messages='activeChat.messages'
					:autofocus='activeChat.id === focusChatId'
					placeholder='Ваш запрос агенту'
					:suggestions='chatSuggestions'
					v-model:draft='activeChat.draft'
					@update:messages='updateMessages(activeChat, $event)'
				)
					template(v-slot:assistant-icon='')
						q-icon(size='16px' aria-hidden='true')
							KeylineIconsBotSharp
					template(v-slot:user-icon='')
						q-icon(name='mdi-account-outline' size='16px' aria-hidden='true')
					template(v-slot:empty='')
						.codex-workspace__empty.text-center.q-px-md
							h2.codex-workspace__section-title Что нужно настроить?
							p.q-mt-sm.q-mb-none Опишите задачу для приложения «{{ activeApplication?.title }}».
				.codex-workspace__empty.text-center.q-px-md(v-else-if='activeApplication')
					h2.codex-workspace__section-title Нет чатов
					q-btn.q-mt-md(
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
	Teleport(v-if='openedArtifacts.length && artifactsTarget' :to='artifactsTarget')
		ArtifactsPanel(
			v-show='artifactsMode !== "closed"'
			v-model='activeArtifact'
			:expanded='chatCollapsed'
			:tabs='openedArtifacts'
			@toggle-chat='toggleChat'
			@close-tab='closeArtifact'
			@close='artifactsMode = "closed"'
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
}

.codex-workspace__empty {
	margin-top: clamp(32px, 12vh, 112px);
}
</style>
