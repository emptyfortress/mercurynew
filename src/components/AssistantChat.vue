<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { uid } from 'quasar'
import type { QInput, QScrollArea } from 'quasar'
import type { AssistantChatMessage } from '@/types/assistantChat'

const RECENT_MESSAGE_LIMIT = 5

const props = defineProps<{
	compact?: boolean
	autofocus?: boolean
	placeholder?: string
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

function isMessageValid(text: string) {
	return text.trim().length > 0
}

async function sendMessage() {
	const text = draft.value.trim()
	if (!text) return

	messages.value = [...messages.value, { id: uid(), role: 'user', text }]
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
			q-chat-message.assistant-chat__message(
				v-for='message in visibleMessages'
				:key='message.id'
				:sent="message.role === 'user'"
				:bg-color="message.role === 'user' ? 'blue-1' : 'blue-grey-1'"
				text-color='primary'
				:text='[message.text]'
			)
				template(v-slot:name='')
					.row.items-center.q-gutter-x-xs(
						:class="{ 'justify-end': message.role === 'user' }"
					)
						slot(:name='message.role + "-icon"')
						span {{ message.role === 'user' ? 'Вы' : 'Ассистент' }}
						template(v-if="!compact && message.role === 'user'")
							q-btn(
								flat round dense size='sm' color='primary' icon='mdi-pencil-outline'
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
							q-btn(
								flat round dense size='sm' color='primary' icon='mdi-close'
								title='Удалить сообщение' @click='removeMessage(message.id)'
							)
	q-form.assistant-chat__composer.col-auto.row.items-center.no-wrap.q-pa-sm(
		@submit='sendMessage'
	)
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
		q-chip.q-ma-none(
			v-for='suggestion in visibleSuggestions'
			:key='suggestion'
			:label='suggestion'
			clickable dense color='secondary' text-color='white'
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

.assistant-chat__message :deep(.q-message-container > div) {
	max-width: 90%;
}

.assistant-chat__message :deep(.q-message-text-content) {
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.assistant-chat__composer {
	gap: 0.5rem;
	border-top: 1px solid var(--my-border-color);
}

.assistant-chat__suggestions {
	gap: 8px;
}
</style>
