<script setup lang="ts">
import { useId } from 'vue'
import AssistantChat from '@/components/AssistantChat.vue'
import RiChatAi4Line from '@/components/icons/RiChatAi4Line.vue'
import type { AssistantChatMessage } from '@/types/assistantChat'

defineProps<{ chatId?: string; contextIds?: readonly string[] }>()
const open = defineModel<boolean>('open', { default: false })
const messages = defineModel<AssistantChatMessage[]>('messages', { required: true })
const draft = defineModel<string>('draft', { required: true })
const titleId = useId()
</script>

<template lang="pug">
q-page-sticky.z-fab(position='bottom-right' :offset='[24, 24]')
	q-btn(
		fab round color='primary' title='ИИ-чат' aria-haspopup='dialog'
		:aria-expanded='open'
	)
		q-icon(aria-hidden='true')
			RiChatAi4Line
		q-menu(
			v-model='open'
			anchor='top right' self='bottom right' :offset='[0, 12]'
			role='dialog' :aria-labelledby='titleId'
		)
			.assistant-chat-menu.column.no-wrap
				.row.items-center.no-wrap.q-gutter-x-sm.q-pa-md.col-auto
					h3.text-subtitle1.text-weight-medium.q-my-none.col-auto(:id='titleId') ИИ-чат
					slot(name='chat-selector')
				AssistantChat.col(
					compact
					:chat-id='chatId'
					v-model:messages='messages'
					v-model:draft='draft'
					:context-ids='contextIds'
				)
					template(v-if='$slots["composer-context"]' v-slot:composer-context='')
						slot(name='composer-context')
</template>

<style scoped lang="scss">
.assistant-chat-menu {
	width: min(24rem, calc(100vw - 32px));
	height: min(25rem, calc(100dvh - 7rem));
}
</style>
