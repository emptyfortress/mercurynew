<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { uid } from 'quasar'
import RoleRulesDialog from '@/components/RoleRulesDialog.vue'
import IconParkOutlineAvatar from '@/components/icons/IconParkOutlineAvatar.vue'
import type { ProcessParticipant } from './BusinessTripPlan'

defineProps<{ showRoleRules?: boolean }>()
const participants = defineModel<ProcessParticipant[]>({ required: true })
const titleId = useId()
const editorTitleId = useId()
const deleteTitleId = useId()
const deleteMessageId = useId()
const editorOpen = ref(false)
const deleteOpen = ref(false)
const editingId = ref<string>()
const nameDraft = ref('')
const descriptionDraft = ref('')
const participantToDelete = ref<ProcessParticipant>()
const roleRulesOpen = ref(false)
const roleRulesParticipantId = ref<string>()
const roleRulesParticipant = computed(() =>
	participants.value.find(({ id }) => id === roleRulesParticipantId.value)
)

function openEditor(participant?: ProcessParticipant) {
	editingId.value = participant?.id
	nameDraft.value = participant?.name ?? ''
	descriptionDraft.value = participant?.description ?? ''
	editorOpen.value = true
}

function saveParticipant() {
	const name = nameDraft.value.trim()
	if (!name) return

	const participant = {
		id: editingId.value ?? uid(),
		name,
		description: descriptionDraft.value.trim(),
	}
	participants.value = editingId.value
		? participants.value.map((entry) =>
			entry.id === participant.id ? { ...entry, ...participant } : entry
		)
		: [...participants.value, participant]
	editorOpen.value = false
}

function openRoleRules(participant: ProcessParticipant) {
	roleRulesParticipantId.value = participant.id
	roleRulesOpen.value = true
}

function saveRoleRule(roleRule?: string) {
	participants.value = participants.value.map((participant) =>
		participant.id === roleRulesParticipantId.value ? { ...participant, roleRule } : participant
	)
}

function confirmDelete(participant: ProcessParticipant) {
	participantToDelete.value = participant
	deleteOpen.value = true
}

function deleteParticipant() {
	participants.value = participants.value.filter(({ id }) => id !== participantToDelete.value?.id)
	deleteOpen.value = false
}
</script>

<template lang="pug">
section.q-mb-md(:aria-labelledby='titleId')
	.row.items-center.justify-between.q-gutter-sm.q-mb-sm
		h3.participants__heading(:id='titleId') Участники процесса
		q-btn(
			flat dense no-caps color='primary'
			icon='mdi-plus' label='Добавить'
			aria-haspopup='dialog'
			@click='openEditor()'
		)
	q-list.q-pa-none.q-my-none.rounded-borders(
		v-if='participants.length'
		tag='ul' bordered separator
	)
		q-item(v-for='participant in participants' :key='participant.id' tag='li')
			q-item-section
				q-item-label.participants__name.text-weight-medium {{ participant.name }}
				q-item-label.participants__description(v-if='participant.description' caption)
					| {{ participant.description }}
			q-item-section(side top)
				.row.no-wrap
					q-btn(
						flat round dense size='sm' color='primary'
						icon='mdi-pencil-outline'
						:title='"Редактировать участника «" + participant.name + "»"'
						aria-haspopup='dialog'
						@click='openEditor(participant)'
					)
					q-btn(
						v-if='showRoleRules'
						flat round dense size='sm' color='primary'
						:title='"Правила выбора для «" + participant.name + "»"'
						aria-haspopup='dialog'
						@click='openRoleRules(participant)'
					)
						q-icon(aria-hidden='true')
							IconParkOutlineAvatar
					q-btn(
						flat round dense size='sm' color='negative'
						icon='mdi-delete-outline'
						:title='"Удалить участника «" + participant.name + "»"'
						aria-haspopup='dialog'
						@click='confirmDelete(participant)'
					)
	p.text-grey-7.q-mb-none(v-else='') Список участников пуст.
	q-dialog(
		v-model='editorOpen'
		backdrop-filter='blur(4px) saturate(150%)'
		:aria-labelledby='editorTitleId'
	)
		q-card(style='width: 400px')
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-form(@submit='saveParticipant')
				q-card-section
					h4.text-h6.q-my-none(:id='editorTitleId')
						| {{ editingId ? 'Редактировать участника' : 'Добавить участника' }}
				q-card-section.q-pt-none.q-gutter-y-sm
					q-input(v-model='nameDraft' label='Название роли' outlined dense autofocus)
					q-input(
						v-model='descriptionDraft'
						label='Обязанности'
						type='textarea' rows='3'
						outlined dense
					)
				q-card-actions(align='right')
					q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
					q-btn(
						unelevated no-caps color='primary' type='submit'
						:label='editingId ? "Сохранить" : "Добавить"'
						:disable='!nameDraft.trim()'
					)
	q-dialog(
		v-model='deleteOpen'
		backdrop-filter='blur(4px) saturate(150%)'
		:aria-labelledby='deleteTitleId'
		:aria-describedby='deleteMessageId'
	)
		q-card(style='width: 400px')
			q-btn.close(round color='negative' icon='mdi-close' title='Закрыть' v-close-popup)
			q-card-section
				h4.text-h6.q-my-none(:id='deleteTitleId') Удалить участника?
			q-card-section.participants__name.q-pt-none(:id='deleteMessageId')
				| Участник «{{ participantToDelete?.name }}» будет удалён из списка участников процесса.
			q-card-actions(align='right')
				q-btn(flat no-caps color='primary' label='Отмена' v-close-popup)
				q-btn(unelevated no-caps color='negative' label='Удалить' @click='deleteParticipant')
	RoleRulesDialog(
		v-if='roleRulesOpen && roleRulesParticipant'
		v-model='roleRulesOpen'
		:role='roleRulesParticipant.name'
		:pers='roleRulesParticipant.roleRule'
		@set='saveRoleRule'
	)
</template>

<style scoped lang="scss">
.participants__heading {
	margin-block: 0;
	font-size: 1rem;
	font-weight: 600;
	line-height: 1.5;
}

.participants__name,
.participants__description {
	overflow-wrap: anywhere;
}

.participants__description {
	white-space: pre-line;
}
</style>
