<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useStorage } from '@vueuse/core'
import { uid } from 'quasar'
import RoleRulesDialog from '@/components/RoleRulesDialog.vue'

type PromptMessage = {
	id: string
	role: 'user' | 'assistant'
	text: string
}

type ProcessParticipant = {
	id: string
	name: string
	roleRule?: string
}

const props = defineProps<{ applicationId: string; initialApplicationName: string }>()
const emit = defineEmits<{ next: []; roleRulesReady: [ready: boolean] }>()
const participantsByApplication = useStorage<Record<string, ProcessParticipant[]>>(
	'assistant-process-participants',
	{
		'business-trips': [
			{ id: 'employee', name: 'Сотрудник' },
			{ id: 'manager', name: 'Руководитель' },
			{ id: 'accountant', name: 'Бухгалтер' },
		],
	}
)

const messages = ref<PromptMessage[]>([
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
	{
		id: 'business-trips-details',
		role: 'user',
		text: 'Согласовываем с руководителем и бухгалтером, расходы учитываем.',
	},
])
const participants = computed(() => participantsByApplication.value[props.applicationId] ?? [])
const newMessageId = ref<string>()
const applicationName = ref(props.initialApplicationName)
const specification = ref('')
const showSpecification = ref(false)
const newParticipantName = ref('')
const roleRulesOpen = ref(false)
const roleRulesParticipant = ref<ProcessParticipant>()
const splitter = ref(50)

watch(
	() => participants.value.length > 0 && participants.value.every(({ roleRule }) => !!roleRule),
	(ready) => emit('roleRulesReady', ready),
	{ immediate: true }
)

function buildSpecification() {
	specification.value = [
		`Создай приложение «${applicationName.value || 'Новое приложение'}» для подачи заявок на поездки и учёта расходов.`,
		'В заявке укажи сотрудника, место и цель поездки, даты, сумму аванса и вложения. Настрой согласование сначала руководителем, затем бухгалтером. При возврате на доработку уведомляй сотрудника.',
		'Добавь реестр заявок с фильтрами по сотруднику, датам и статусу.',
	].join('\n\n')
	showSpecification.value = true
}

function clearSpecification() {
	specification.value = ''
	showSpecification.value = false
}

function addParticipant() {
	const name = newParticipantName.value.trim()
	if (!name) return

	const applicationParticipants = (participantsByApplication.value[props.applicationId] ??= [])
	applicationParticipants.push({ id: uid(), name })
	newParticipantName.value = ''
}

function removeParticipant(id: string) {
	const index = participants.value.findIndex((participant) => participant.id === id)
	if (index !== -1) participants.value.splice(index, 1)
}

function openRoleRules(participant: ProcessParticipant) {
	roleRulesParticipant.value = participant
	roleRulesOpen.value = true
}

function saveRoleRule(rule?: string) {
	if (roleRulesParticipant.value) roleRulesParticipant.value.roleRule = rule
}

function addMessage(index: number) {
	const message: PromptMessage = { id: uid(), role: 'user', text: '' }
	messages.value.splice(index, 0, message)
	newMessageId.value = message.id
}

function removeMessage(id: string) {
	const index = messages.value.findIndex((message) => message.id === id && message.role === 'user')
	if (index !== -1) messages.value.splice(index, 1)
}
</script>

<template lang="pug">
q-splitter.prompt-designer(
	v-model='splitter'
	:limits='[0, 55]'
	:separator-style="{ backgroundColor: 'var(--my-border-color)' }"
	before-class='overflow-hidden'
	after-class='overflow-hidden'
)
	template(v-slot:before='')
		q-scroll-area.full-height(:content-style="{ paddingRight: '1rem' }")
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
					.prompt-designer__reply(v-else='') {{ message.text }}
				q-separator.prompt-designer__separator
				.row.justify-center.q-pt-xs
					q-btn(
						flat dense no-caps size='sm' color='primary' icon='mdi-plus'
						label='Добавить сообщение' @click='addMessage(index + 1)'
					)
	template(v-slot:after='')
		q-scroll-area.full-height(:content-style="{ paddingLeft: '1rem', paddingRight: '0.75rem' }")
			section.prompt-designer__preview
				.row.items-center.q-gutter-md
					label.prompt-designer__field-label(for='application-name') Название приложения
					q-input.prompt-designer__name-input.col(
						id='application-name'
						v-model='applicationName'
						outlined dense bg-color='white' hide-bottom-space
					)
					q-btn(
						unelevated no-caps color='primary' label='Собрать спеку'
						@click='buildSpecification'
					)
				template(v-if='showSpecification')
					h3#prompt-specification-title.text-subtitle1.text-weight-medium.q-mt-md.q-mb-none Спецификация
					q-input(
						class='prompt-designer__specification'
						v-model='specification'
						type='textarea' autogrow borderless
						input-style='min-height: 120px'
						placeholder='Нажмите, чтобы ввести спецификацию'
						aria-labelledby='prompt-specification-title'
					)
					h3.text-subtitle1.text-weight-medium.q-mt-md.q-mb-sm Участники процесса
					q-list(dense separator)
						q-item(v-for='participant in participants' :key='participant.id')
							q-item-section {{ participant.name }}
							q-item-section(side)
								.row.items-center.no-wrap.q-gutter-xs
									q-btn(
										flat round dense size='sm' color='primary' icon='mdi-pencil'
										title='Редактировать участника'
										aria-haspopup='dialog'
										@click='openRoleRules(participant)'
									)
									q-btn(
										flat round dense size='sm' color='primary' icon='mdi-close'
										title='Удалить участника'
										@click='removeParticipant(participant.id)'
									)
					q-form.prompt-designer__participant-form.row.items-center.q-gutter-sm.q-mt-sm(
						@submit.prevent='addParticipant'
					)
						q-input.col(
							v-model='newParticipantName'
							label='Имя или роль'
							outlined dense hide-bottom-space
						)
						q-btn(
							flat round dense color='primary' icon='mdi-plus'
							title='Добавить участника'
							:disable='!newParticipantName.trim()'
							type='submit'
						)
			.row.items-center.q-gutter-x-sm.q-mt-xs.q-pb-xs
				q-btn(flat no-caps color='primary' label='Очистить' @click='clearSpecification')
				q-btn(unelevated no-caps color='primary' label='Далее' @click="emit('next')")
RoleRulesDialog(
	v-if='roleRulesOpen'
	v-model='roleRulesOpen'
	:role='roleRulesParticipant?.name'
	:pers='roleRulesParticipant?.roleRule'
	@set='saveRoleRule'
)
</template>

<style scoped lang="scss">
.prompt-designer {
	flex: 1 1 0;
	min-height: 0;
}

.prompt-designer__field-label {
	flex: 0 0 auto;
	white-space: nowrap;
}

.prompt-designer__role {
	padding: 0.125rem 0.5rem;
	border-radius: var(--rad);
	background: var(--bgLight);
	color: var(--dark2);
}

.prompt-designer__reply {
	min-height: 72px;
	margin-right: 1.5rem;
	padding: 0.75rem 1rem;
	border-radius: var(--rad);
	background: var(--bg-panel);
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}

.prompt-designer__specification {
	border-radius: var(--rad);
}

.prompt-designer__specification :deep(.q-field__control) {
	background: transparent;
	transition: background-color 0.15s ease;
}

.prompt-designer__specification :deep(.q-field__control:before),
.prompt-designer__specification :deep(.q-field__control:hover:before) {
	background: transparent;
	opacity: 0;
}

.prompt-designer__specification.q-field--focused :deep(.q-field__control) {
	background: var(--bgLight);
}

.prompt-designer__specification :deep(.q-field__native) {
	padding-right: 0.75rem;
	padding-left: 0.75rem;
}

.prompt-designer__separator {
	background: var(--my-border-color);
}
</style>
