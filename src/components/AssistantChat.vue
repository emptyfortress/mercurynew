<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { uid } from 'quasar'
import type { QInput, QScrollArea } from 'quasar'
import type { AssistantChatMessage } from '@/types/assistantChat'

const RECENT_MESSAGE_LIMIT = 5
const messageTimeFormat = new Intl.DateTimeFormat('ru-RU', {
	weekday: 'long',
	hour: '2-digit',
	minute: '2-digit',
})

const props = defineProps<{
	compact?: boolean
	chatId?: string
	autofocus?: boolean
	placeholder?: string
	contextIds?: readonly string[]
	suggestions?: readonly string[]
}>()
const messages = defineModel<AssistantChatMessage[]>('messages', { required: true })
const draft = defineModel<string>('draft', { required: true })
const visibleMessages = computed(() =>
	props.compact ? messages.value.slice(-RECENT_MESSAGE_LIMIT) : messages.value
)
const visibleSuggestions = computed(() =>
	messages.value.at(-1)?.role === 'user' ? props.suggestions ?? [] : []
)
const messageInput = ref<QInput>()
const chatScrollArea = ref<QScrollArea>()
const attachmentDialogOpen = ref(false)

function scrollToLatestMessage() {
	const scrollArea = chatScrollArea.value
	if (scrollArea) {
		scrollArea.setScrollPosition('vertical', scrollArea.getScrollTarget().scrollHeight)
	}
}

onMounted(() => {
	if (props.compact) void nextTick(scrollToLatestMessage)
})

watch(() => props.chatId, scrollToLatestMessage, { flush: 'post' })

function isMessageValid(text: string) {
	return text.trim().length > 0
}

async function sendMessage() {
	const text = draft.value.trim()
	if (!text) return

	const message: AssistantChatMessage = { id: uid(), role: 'user', text, sentAt: Date.now() }
	if (props.contextIds?.length === 1) {
		message.contextId = props.contextIds[0]
	} else if (props.contextIds?.length) {
		message.contextIds = [...props.contextIds]
	}
	messages.value = [...messages.value, message]
	draft.value = ''
	await nextTick()
	scrollToLatestMessage()
	messageInput.value?.focus()
}

function sendMessageOnEnter(event: KeyboardEvent) {
	if (event.isComposing) return

	event.preventDefault()
	void sendMessage()
}

async function applySuggestion(suggestion: string) {
	draft.value = suggestion
	await nextTick()
	messageInput.value?.focus()
}

function removeMessage(id: string) {
	messages.value = messages.value.filter((message) => message.id !== id || message.role !== 'user')
}

function updateMessage(id: string, text: string) {
	messages.value = messages.value.map((message) =>
		message.id === id ? { ...message, text } : message
	)
}
</script>

<template lang="pug">
.assistant-chat.column.no-wrap
	q-scroll-area.col(ref='chatScrollArea' :content-style="{ width: '100%' }")
		.q-px-md.q-pt-xs(role='log')
			slot(v-if='!visibleMessages.length' name='empty')
			.assistant-chat__message-group.q-mb-sm(
				v-for='message in visibleMessages'
				:key='message.id'
				:class='{ "assistant-chat__message-group_sent": message.role === "user" }'
			)
				q-chat-message.assistant-chat__message.q-mb-none(
					:sent='message.role === "user"'
					:bg-color='message.role === "user" ? "blue-1" : "blue-grey-1"'
					text-color='primary'
					:text='[message.text]'
				)
					template(v-slot:name='')
						.row.items-center.q-gutter-x-xs(
							:class='{ "justify-end": message.role === "user" }'
						)
							slot(:name='message.role + "-icon"')
							span {{ message.role === 'user' ? 'Вы' : 'Ассистент' }}
				.assistant-chat__message-meta.row.items-center.q-pt-xs(
					v-if='message.sentAt !== undefined || (!compact && message.role === "user")'
					:class='{ "justify-end": message.role === "user" }'
				)
					time.text-caption.text-grey-7(
						v-if='message.sentAt !== undefined'
						:datetime='new Date(message.sentAt).toISOString()'
					) {{ messageTimeFormat.format(message.sentAt) }}
					template(v-if='!compact && message.role === "user"')
						q-btn.q-ml-xs(
							flat round dense size='xs' color='secondary' icon='mdi-pencil-outline'
							title='Редактировать сообщение'
						)
							q-popup-edit(
								:model-value='message.text'
								buttons label-set='Сохранить' label-cancel='Отмена'
								:validate='isMessageValid'
								@update:model-value='updateMessage(message.id, $event)'
								v-slot='scope'
							)
								q-input(
									v-model='scope.value'
									type='textarea' rows='3' autofocus outlined
									label='Сообщение'
								)
						q-btn.q-ml-xs(
							flat round dense size='xs' color='secondary' icon='mdi-delete-outline'
							title='Удалить сообщение' @click='removeMessage(message.id)'
						)
	q-form.assistant-chat__composer.col-auto.q-pa-sm(@submit='sendMessage')
		.q-mb-xs(v-if='$slots["composer-context"]')
			slot(name='composer-context')
		.assistant-chat__input-row.row.items-center.no-wrap
			q-input.col(
				ref='messageInput'
				v-model='draft'
				type='textarea' rows='2' outlined dense bg-color='white' hide-bottom-space
				input-style='resize: none'
				title='Сообщение'
				:autofocus='autofocus'
				:placeholder="placeholder ?? (compact ? 'Напишите сообщение' : 'Опишите приложение')"
				@keydown.enter.exact='sendMessageOnEnter'
			)
				template(v-if='!compact' v-slot:prepend='')
					q-btn(
						type='button' flat round dense color='primary' icon='mdi-plus'
						title='Добавить файл' aria-haspopup='dialog'
						@click='attachmentDialogOpen = true'
					)
			q-btn(
				type='submit' flat round dense color='primary' icon='mdi-send'
				title='Отправить сообщение'
				:disable='!isMessageValid(draft)'
			)
	.assistant-chat__suggestions.col-auto.row.q-px-sm.q-pb-sm(v-if='visibleSuggestions.length')
		q-chip.assistant-chat__suggestion.q-ma-none(
			v-for='suggestion in visibleSuggestions'
			:key='suggestion'
			:label='suggestion'
			clickable dense :ripple='false'
			@click='applySuggestion(suggestion)'
		)
	q-dialog(
		v-if='!compact'
		v-model='attachmentDialogOpen'
		backdrop-filter='blur(4px) saturate(150%)'
		aria-labelledby='prompt-attachment-title'
	)
		q-card(style='width: 400px')
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-card-section
				.text-h6#prompt-attachment-title Добавьте файл в чат
			q-card-actions(align='right')
				q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
				q-btn(unelevated no-caps color='primary' label='Добавить' v-close-popup)
</template>

<style scoped lang="scss">
.assistant-chat {
	min-height: 0;
}

.assistant-chat__message-group {
	width: fit-content;
	max-width: 90%;
}

.assistant-chat__message-group_sent {
	margin-inline-start: auto;
}

.assistant-chat__message :deep(.q-message-text-content) {
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

@media (hover: hover) {
	.assistant-chat__message-meta {
		opacity: 0;
		pointer-events: none;
	}

	.assistant-chat__message-group:hover .assistant-chat__message-meta,
	.assistant-chat__message-group:focus-within .assistant-chat__message-meta {
		opacity: 1;
		pointer-events: auto;
	}
}

.assistant-chat__composer {
	border-top: 1px solid var(--my-border-color);
}

.assistant-chat__input-row {
	gap: 0.5rem;
}

.assistant-chat__suggestions {
	gap: 8px;
}

.assistant-chat__suggestion {
	background-color: transparent;
	color: var(--q-secondary);
}

.assistant-chat__suggestion :deep(.q-focus-helper) {
	display: none;
}

.no-touch .assistant-chat__suggestion:hover {
	background-color: var(--q-secondary);
	color: white;
}
</style>
