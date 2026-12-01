<script setup lang="ts">
import { computed, ref } from 'vue'
import { useStorage } from '@vueuse/core'
import { uid } from 'quasar'

type PromptMessage = {
	id: string
	role: 'user' | 'assistant'
	text: string
}

const props = defineProps<{ applicationId: string }>()
const emit = defineEmits<{ next: [] }>()
const messagesByApplication = useStorage<Record<string, PromptMessage[]>>('assistant-prompt-messages', {
	'business-trips': [
		{
			id: 'business-trips-request',
			role: 'user',
			text: 'Собери приложение для подачи и согласования заявок на командировку.',
		},
		{
			id: 'business-trips-reply',
			role: 'assistant',
			text: 'Кто согласует заявку и нужно ли учитывать расходы после поездки?',
		},
	],
})

const messages = computed(() => messagesByApplication.value[props.applicationId] ?? [])
const newMessageId = ref<string>()
const showDemoPrompt = ref(false)

function addMessage(index: number) {
	const message: PromptMessage = { id: uid(), role: 'user', text: '' }
	const applicationMessages = (messagesByApplication.value[props.applicationId] ??= [])
	applicationMessages.splice(index, 0, message)
	newMessageId.value = message.id
}

function removeMessage(id: string) {
	const index = messages.value.findIndex((message) => message.id === id && message.role === 'user')
	if (index !== -1) messages.value.splice(index, 1)
}
</script>

<template lang="pug">
.prompt-designer
	.prompt-designer__discussion
		.row.justify-center
			q-btn(
				flat dense no-caps size='sm' color='primary' icon='mdi-plus'
				label='Добавить сообщение' @click='addMessage(0)'
			)
		template(v-for='(message, index) in messages' :key='message.id')
			article.q-pt-sm.q-pb-md
				.row.items-center.justify-between.q-mb-sm
					span.prompt-designer__role.text-caption.text-weight-medium(
						:id="'prompt-role-' + message.id"
					)
						| {{ message.role === 'user' ? 'Пользователь' : 'Ассистент' }}
					q-btn(
						v-if="message.role === 'user'"
						flat round dense size='sm' color='primary' icon='mdi-close'
						title='Удалить сообщение' @click='removeMessage(message.id)'
					)
				q-input(
					v-if="message.role === 'user'"
					v-model='message.text'
					type='textarea' outlined autogrow bg-color='white'
					input-style='min-height: 72px'
					placeholder='Введите сообщение'
					:aria-labelledby="'prompt-role-' + message.id"
					:autofocus='message.id === newMessageId'
				)
				.prompt-designer__reply.q-pa-sm(v-else='') {{ message.text }}
			q-separator.prompt-designer__separator
			.row.justify-center.q-pt-xs
				q-btn(
					flat dense no-caps size='sm' color='primary' icon='mdi-plus'
					label='Добавить сообщение' @click='addMessage(index + 1)'
				)
		.row.q-mt-md
			q-btn(
				unelevated no-caps color='primary' label='Собрать промт'
				@click='showDemoPrompt = true'
			)
	div
		q-card.prompt-designer__preview(flat bordered tag='section')
			q-card-section
				h3.text-subtitle1.text-weight-medium.q-my-none Итоговый промт
				div(aria-live='polite')
					template(v-if='showDemoPrompt')
						p.q-mt-sm.q-mb-sm
							| Создай приложение «Командировки» для подачи заявок на поездки и учёта расходов.
						p.q-mb-sm
							| В заявке укажи сотрудника, место и цель поездки, даты, сумму аванса и вложения.
							| Настрой согласование сначала руководителем, затем бухгалтером.
							| При возврате на доработку уведомляй сотрудника.
						p.q-mb-none
							| Добавь реестр заявок с фильтрами по сотруднику, датам и статусу.
		.row.justify-end.q-gutter-sm.q-mt-xs
			q-btn(flat no-caps color='primary' label='Очистить' @click='showDemoPrompt = false')
			q-btn(unelevated no-caps color='primary' label='Далее' @click="emit('next')")
</template>

<style scoped lang="scss">
.prompt-designer {
	display: grid;
	grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
	align-items: start;
	gap: 1rem;
}

.prompt-designer__preview {
	min-height: 8rem;
	border-color: var(--my-border-color);
}

@media (max-width: 720px) {
	.prompt-designer {
		grid-template-columns: minmax(0, 1fr);
	}
}

.prompt-designer__role {
	padding: 0.125rem 0.5rem;
	border-radius: var(--rad);
	background: var(--bgLight);
	color: var(--dark2);
}

.prompt-designer__reply {
	min-height: 72px;
	border-radius: var(--rad);
	background: var(--bgLight);
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.prompt-designer__separator {
	background: var(--my-border-color);
}
</style>
