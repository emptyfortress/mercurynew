<script setup lang="ts">
defineProps<{ title: string; active: boolean; caption?: string }>()
const emit = defineEmits<{ select: []; rename: []; delete: [] }>()
</script>

<template lang="pug">
q-item.codex-chat-item(
	clickable
	:active='active'
	active-class='codex-chat-item_active'
	:title='title'
	@click='emit("select")'
)
	q-item-section(avatar)
		q-icon(name='mdi-message-outline' size='18px')
	q-item-section
		q-item-label(lines='1') {{ title }}
		q-item-label(v-if='caption' caption lines='1') {{ caption }}
	q-item-section(side)
		q-btn.codex-chat-item__actions(
			flat round dense size='sm' color='primary'
			icon='mdi-dots-vertical'
			title='Действия с чатом'
			aria-haspopup='menu'
			@click.stop=''
			@keyup.stop=''
		)
			q-menu(auto-close anchor='bottom right' self='top right')
				q-list(dense role='menu')
					q-item(clickable role='menuitem' @click='emit("rename")')
						q-item-section Переименовать
					q-item(clickable role='menuitem')
						q-item-section Архивировать
					q-item.text-negative(clickable role='menuitem' @click.stop='emit("delete")')
						q-item-section Удалить
					q-item(clickable role='menuitem')
						q-item-section Копировать ссылку на чат
</template>

<style scoped lang="scss">
.codex-chat-item {
	border-radius: var(--rad);
}

.codex-chat-item_active {
	background: var(--selection);
	color: var(--dark2);
}

.codex-chat-item :deep(.q-item__section--avatar) {
	min-width: 32px;
}

.codex-chat-item__actions {
	opacity: 0;
	pointer-events: none;
}

.no-touch .codex-chat-item:hover .codex-chat-item__actions,
.codex-chat-item__actions:focus-visible {
	opacity: 1;
	pointer-events: auto;
}
</style>
